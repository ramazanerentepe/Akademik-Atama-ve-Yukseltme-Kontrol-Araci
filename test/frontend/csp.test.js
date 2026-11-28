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

const html = dosyalar(kok, '.html').map((yol) => ({ yol, metin: readFileSync(yol, 'utf8') }));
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
      expect(metin, yol).not.toMatch(/setAttribute\(\s*['"]style['"]/);
      expect(metin, yol).not.toMatch(/\.style\.(?!setProperty|getPropertyValue)[a-zA-Z]+\s*=/);
      expect(metin, yol).not.toMatch(/\beval\(|new Function\(/);
    }
  });

  it('sayfalar yalnızca kendi kökündeki stil dosyalarını kullanır', () => {
    for (const { yol, metin } of html) {
      for (const [, href] of metin.matchAll(/<link\b[^>]*href="([^"]+)"/g)) expect(href.startsWith('/'), `${yol}: ${href}`).toBe(true);
    }
  });
});
