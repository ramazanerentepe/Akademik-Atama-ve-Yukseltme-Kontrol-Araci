// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Lisans ve yazar atfı: AGPL-3.0-only, ek şartlar, NOTICE ve arayüzdeki atıf satırı.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEGERLENDIRME_NOTU } from '../../frontend/js/sayfalar/hesap/sonuc.js';

const kok = fileURLToPath(new NodeURL('../../', import.meta.url));
const oku = (yol) => readFileSync(join(kok, yol), 'utf8');

function htmller(klasor) {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return htmller(yol);
    return ad.endsWith('.html') ? [yol] : [];
  });
}

describe('lisans ve atıf', () => {
  it('tüm frontend sayfalarının alt bilgisinde yazar atfı, lisans bağlantısı ve "kullanıcı beyanı" notu var', () => {
    const sayfalar = htmller(join(kok, 'frontend'));
    expect(sayfalar.length).toBeGreaterThanOrEqual(12);
    for (const yol of sayfalar) {
      const metin = readFileSync(yol, 'utf8');
      const alt = metin.match(/<footer\b[\s\S]*?<\/footer>/);
      expect(alt, yol).not.toBeNull();
      expect(alt[0], yol).toContain('© 2026 Ramazan Eren Tepe');
      expect(alt[0], yol).toContain('AGPL-3.0');
      expect(alt[0], yol).toContain(DEGERLENDIRME_NOTU);
      expect(alt[0], yol).toMatch(/<a href="\/lisans\.html#kaynak-kod" rel="noopener">Kaynak kod<\/a>/);
    }
  });

  it('baskıda alt bilgi gizlenmez; yalnızca atıf dışı satırlar gizlenir', () => {
    const css = oku('frontend/css/yazdir.css');
    const gizleme = css.match(/\.yazdirma-gizle,[^{]*\{/)[0];
    expect(gizleme).not.toContain('.alt-bilgi');
    for (const ad of ['index.html', 'hesapla.html']) {
      const alt = oku(`frontend/${ad}`).match(/<footer\b[\s\S]*?<\/footer>/)[0];
      expect(alt).not.toMatch(/<footer class="[^"]*yazdirma-gizle/);
      expect(alt).toMatch(/<p class="atif">/);
    }
  });

  it('lisans sayfası kaynak kod adresini ve ek şartları içerir', () => {
    const metin = oku('frontend/lisans.html');
    expect(metin).toContain('https://github.com/ramazanerentepe/Akademik-Atama-ve-Yukseltme-Kontrol-Araci');
    expect(metin).toContain('id="kaynak-kod"');
    expect(metin).toContain('AGPL-3.0-only');
  });

  it('LICENSE yalnızca resmî AGPL v3 metnidir (GitHub lisansı tanısın diye başında ek metin yok)', () => {
    const metin = oku('LICENSE');
    expect(metin.trimStart().startsWith('GNU AFFERO GENERAL PUBLIC LICENSE')).toBe(true);
    expect(metin).toContain('Version 3, 19 November 2007');
    expect(metin).toContain('13. Remote Network Interaction; Use with the GNU General Public License.');
    expect(metin).not.toContain('Ramazan Eren Tepe');
  });

  it('LICENSE-EK-SARTLAR telif, kapsam ve Madde 7 ek şartlarını içerir', () => {
    const metin = oku('LICENSE-EK-SARTLAR');
    expect(metin).toContain('Copyright (C) 2026 Ramazan Eren Tepe');
    expect(metin).toContain('AGPL-3.0-only');
    expect(metin).toContain('EK ŞARTLAR (AGPL-3.0 Madde 7 uyarınca)');
    expect(metin).toContain('ADDITIONAL TERMS (pursuant to Section 7 of the AGPL-3.0)');
    expect(metin).toContain('Geliştiren: Ramazan Eren Tepe');
  });

  it('NOTICE telif, lisans ve üçüncü taraf bileşenleri belirtir', () => {
    const metin = oku('NOTICE');
    expect(metin).toContain('Copyright (C) 2026 Ramazan Eren Tepe');
    expect(metin).toContain('AGPL-3.0-only');
    expect(metin).toContain('SIL Open Font License');
    expect(metin).toContain('@mui/icons-material');
    const bagimliliklar = Object.keys(JSON.parse(oku('uygulama/package.json')).dependencies);
    for (const ad of bagimliliklar) expect(metin, ad).toContain(`- ${ad} `);
  });

  it('package.json dosyalarında lisans ve yazar alanları doğru', () => {
    for (const yol of ['package.json', 'uygulama/package.json']) {
      const paket = JSON.parse(oku(yol));
      expect(paket.license, yol).toBe('AGPL-3.0-only');
      expect(paket.author, yol).toBe('Ramazan Eren Tepe');
    }
  });
});
