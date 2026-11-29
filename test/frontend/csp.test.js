// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Katı CSP (script-src 'self'; style-src 'self') ile uyumu kaynak düzeyinde denetler.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const kok = fileURLToPath(new NodeURL('../../frontend/', import.meta.url));

function dosyalar(klasor, uzanti) {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol, uzanti);
    return ad.endsWith(uzanti) ? [yol] : [];
  });
}

/** JS kaynağında CSP'yi ya da güvenli DOM kuralını bozacak kalıplar (ad -> kural). */
const JS_YASAKLARI = {
  'style özniteliği (tırnak)': /setAttribute\(\s*['"]style['"]/,
  'style özniteliği (şablon dizgisi)': /setAttribute\(\s*`style`/,
  // el() çağrısında küçük harfli onxxx anahtarına dizge değeri (satır içi olay işleyici).
  'el() olay dizgisi': /\bel\([^()]*\{[^{}]*\bon[a-z]+\s*:\s*['"`]/,
  'protokol göreli adres': /\b(?:href|src)\b['"]?\s*[:,=]\s*['"`]\s*\/\//,
  'dış http adresi': /\b(?:href|src)\b['"]?\s*[:,=]\s*['"`]\s*https?:/,
  'javascript adresi': /javascript\s*:/i,
  'document.write': /document\.write(?:ln)?\s*\(/,
  'setTimeout dizgisi': /\bsetTimeout\(\s*['"`]/,
  'setInterval dizgisi': /\bsetInterval\(\s*['"`]/,
  srcdoc: /srcdoc/i,
};

// Tek istisna: lisans sayfası, kaynak kodun GitHub adresine düz bir <a href> bağlantısı verir (yalnızca gezinti;
// betik, stil ya da veri yüklemez). Başka hiçbir sayfada ya da adreste dış bağlantıya izin verilmez.
const KAYNAK_KOD_BAGLANTISI = /href="https:\/\/github\.com\/ramazanerentepe\/Akademik-Atama-ve-Yukseltme-Kontrol-Araci"/g;

const html = dosyalar(kok, '.html').map((yol) => {
  const metin = readFileSync(yol, 'utf8');
  return { yol, metin: yol.endsWith('lisans.html') ? metin.replace(KAYNAK_KOD_BAGLANTISI, 'href="/"') : metin };
});
const js = dosyalar(join(kok, 'js'), '.js').map((yol) => ({ yol, metin: readFileSync(yol, 'utf8') }));

describe('CSP uyumu', () => {
  it('HTML sayfalarında satır içi betik, stil ya da olay özniteliği yok', () => {
    expect(html.length).toBeGreaterThanOrEqual(3);
    for (const { yol, metin } of html) {
      const betikler = [...metin.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
      for (const [, oznitelik, govde] of betikler) {
        expect(oznitelik, yol).toMatch(/\bsrc="\/js\//);
        expect(govde.trim(), yol).toBe('');
      }
      expect(metin, yol).not.toMatch(/<style\b/);
      expect(metin, yol).not.toMatch(/\sstyle=/);
      expect(metin, yol).not.toMatch(/\son[a-z]+=/);
      expect(metin, yol).not.toMatch(/http-equiv/i);
    }
  });

  it('JS modüllerinde innerHTML, style özniteliği, eval ya da Function yok', () => {
    for (const { yol, metin } of js) {
      expect(metin, yol).not.toMatch(/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML/);
      expect(metin, yol).not.toMatch(/\.style\.(?!setProperty|getPropertyValue)[a-zA-Z]+\s*=/);
      expect(metin, yol).not.toMatch(/\beval\(|new Function\(/);
      for (const [ad, kural] of Object.entries(JS_YASAKLARI)) expect(metin, `${yol}: ${ad}`).not.toMatch(kural);
    }
  });

  it('yasak kalıp denetimleri gerçekten yakalar (denetimin denetimi)', () => {
    const ornekler = {
      'style özniteliği (tırnak)': "oge.setAttribute('style', 'x')",
      'style özniteliği (şablon dizgisi)': 'oge.setAttribute(`style`, x)',
      'el() olay dizgisi': "el('button', { type: 'button', onclick: 'zararli()' })",
      'protokol göreli adres': "el('script', { src: '//cdn.example/x.js' })",
      'dış http adresi': "a.setAttribute('href', 'https://example.com')",
      'javascript adresi': "el('a', { href: 'javascript:void(0)' })",
      'document.write': "document.write('<b>x</b>')",
      'setTimeout dizgisi': "setTimeout('ac()', 10)",
      'setInterval dizgisi': 'setInterval(`ac()`, 10)',
      srcdoc: "el('iframe', { srcdoc: x })",
    };
    expect(Object.keys(ornekler).sort()).toEqual(Object.keys(JS_YASAKLARI).sort());
    for (const [ad, kod] of Object.entries(ornekler)) expect(kod, ad).toMatch(JS_YASAKLARI[ad]);
    // Zararsız kullanımlar yanlış alarm vermez.
    for (const kod of [
      "el('button', { onClick: () => ac(), metin: 'Onay' })",
      "const etiketler = { onay: 'Onay' };",
      'setTimeout(() => ac(), 0)',
      "const SVG = 'http://www.w3.org/2000/svg';",
      "el('a', { href: '/admin/' })",
    ]) {
      for (const [ad, kural] of Object.entries(JS_YASAKLARI)) expect(kod, `${ad}: ${kod}`).not.toMatch(kural);
    }
  });

  it('HTML sayfalarında dış kaynak, javascript adresi ve srcdoc yok', () => {
    for (const { yol, metin } of html) {
      expect(metin, yol).not.toMatch(/\b(?:href|src|action|formaction)\s*=\s*["']\s*(?:\/\/|https?:)/i);
      expect(metin, yol).not.toMatch(/javascript\s*:/i);
      expect(metin, yol).not.toMatch(/srcdoc/i);
    }
  });

  it('sayfalar yalnızca kendi kökündeki stil dosyalarını kullanır', () => {
    for (const { yol, metin } of html) {
      for (const [, href] of metin.matchAll(/<link\b[^>]*href="([^"]+)"/g)) expect(href.startsWith('/'), `${yol}: ${href}`).toBe(true);
    }
  });
});
