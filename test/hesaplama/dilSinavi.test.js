// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { dilSinaviDegerlendir } from '../../frontend/js/hesaplama/dilSinavi.js';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';

const json = JSON.parse(readFileSync(new URL('../frontend/yardimcilar/kuralSeti.json', import.meta.url), 'utf8'));
const BASVURU = new Date('2027-05-01');
/** @param {Object<string, any>} beyanlar @param {Date} [basvuru] */
const degerlendir = (beyanlar, basvuru = BASVURU) => dilSinaviDegerlendir(json.dilSinavlari, beyanlar, basvuru);
const TARIH = { DIL_SINAV_TARIHI: '2025-05-01' };

describe('dilSinaviDegerlendir', () => {
  test.each(['YDS', 'E_YDS', 'KPDS', 'UDS', 'YOKDIL'])('%s puanı doğrudan sayılır', (kod) => {
    expect(degerlendir({ DIL_SINAVI: kod, DIL_PUANI: 72.5, ...TARIH })).toEqual({
      durum: 'GECERLI', sinav: json.dilSinavlari.find((/** @type {any} */ s) => s.kod === kod).ad,
      sonuc: '72,5', karsilik: 72.5, puan: 72.5, gecerlilikSonu: '2030-05-01', dogrudan: true,
    });
  });

  test('sınav tarihinden 5 yıl sonraki gün dahil geçerlidir, ertesi gün süresi dolar', () => {
    const beyan = { DIL_SINAVI: 'YDS', DIL_PUANI: 80, DIL_SINAV_TARIHI: '2022-05-01' };
    expect(degerlendir(beyan)).toMatchObject({ durum: 'GECERLI', puan: 80, gecerlilikSonu: '2027-05-01' });
    expect(degerlendir(beyan, new Date('2027-05-02'))).toMatchObject({ durum: 'SURESI_DOLMUS', puan: 0, karsilik: 80 });
  });

  test.each([
    ['TOEFL_IBT', 120, 100], ['TOEFL_IBT', 78, 65], ['TOEFL_IBT', 77, 60], ['TOEFL_IBT', 102, 85],
    ['PTE_ACADEMIC', 67, 65], ['PTE_ACADEMIC', 66, 60], ['LINGUASKILL', 153, 67], ['LINGUASKILL', 230, 100],
    ['OXFORD', 115, 64], ['OXFORD', 116, 67], ['OXFORD_ADVANCED', 146, 85],
  ])('%s %d → %d (puanı aşmayan en yüksek satır)', (kod, puan, karsilik) => {
    expect(degerlendir({ DIL_SINAVI: kod, DIL_PUANI: puan, ...TARIH })).toMatchObject({ durum: 'GECERLI', karsilik, puan: karsilik });
  });

  test.each([
    ['CAMBRIDGE_C1', 'B', 70], ['TESTDAF', 'TDN_3', 75], ['TELC', 'C1_AUSREICHEND', 65], ['GOETHE', 'C2_GUT', 95],
    ['DELF_DALF', 'DELF_B2', 60], ['CELI', 'CELI_4', 80], ['DELE', 'C2', 100], ['TORFL', 'L3_66', 65], ['DSD_II', 'C1', 80],
  ])('%s %s → %d (düzey seçimi)', (kod, duzey, karsilik) => {
    expect(degerlendir({ DIL_SINAVI: kod, DIL_DUZEYI: duzey, ...TARIH })).toMatchObject({ durum: 'GECERLI', karsilik });
  });

  test('uluslararası sınavda belgede yazan geçerlilik tarihi 5 yılın yerine geçer; ÖSYM sınavında yok sayılır', () => {
    const belge = { DIL_GECERLILIK_SONU: '2027-04-30', DIL_PUANI: 90, ...TARIH };
    expect(degerlendir({ ...belge, DIL_SINAVI: 'TOEFL_IBT' })).toMatchObject({ durum: 'SURESI_DOLMUS', gecerlilikSonu: '2027-04-30', puan: 0 });
    expect(degerlendir({ ...belge, DIL_SINAVI: 'YDS' })).toMatchObject({ durum: 'GECERLI', gecerlilikSonu: '2030-05-01' });
    expect(degerlendir({ DIL_SINAVI: 'TOEFL_IBT', DIL_PUANI: 90, DIL_GECERLILIK_SONU: '2027-06-01' }).durum).toBe('GECERLI');
  });

  test.each([
    ['SINAV_YOK', { DIL_PUANI: 72 }],
    ['SINAV_YOK', { DIL_SINAVI: 'BASKA', DIL_PUANI: 72, ...TARIH }],
    ['SONUC_YOK', { DIL_SINAVI: 'YDS', ...TARIH }],
    ['SONUC_YOK', { DIL_SINAVI: 'DELE', DIL_PUANI: 80, ...TARIH }],
    ['SONUC_GECERSIZ', { DIL_SINAVI: 'YDS', DIL_PUANI: 101, ...TARIH }],
    ['SONUC_GECERSIZ', { DIL_SINAVI: 'TOEFL_IBT', DIL_PUANI: 121, ...TARIH }],
    ['SONUC_GECERSIZ', { DIL_SINAVI: 'YDS', DIL_PUANI: -1, ...TARIH }],
    ['KARSILIK_YOK', { DIL_SINAVI: 'TOEFL_IBT', DIL_PUANI: 47, ...TARIH }],
    ['TARIH_YOK', { DIL_SINAVI: 'YDS', DIL_PUANI: 72 }],
    ['TARIH_YOK', { DIL_SINAVI: 'YDS', DIL_PUANI: 72, DIL_SINAV_TARIHI: 'bozuk' }],
    ['TARIH_ILERI', { DIL_SINAVI: 'YDS', DIL_PUANI: 72, DIL_SINAV_TARIHI: '2027-05-02' }],
  ])('%s: puan sayılmaz', (durum, beyanlar) => {
    expect(degerlendir(beyanlar)).toMatchObject({ durum, puan: 0 });
  });
});

describe('dil koşulu (Madde 2.6)', () => {
  const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json));
  /** @param {Object<string, any>} beyanlar */
  const kosul = (beyanlar) => {
    const rapor = motor.calistir([], { kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01', beyanlar });
    return /** @type {any} */ (rapor.toJSON()).kosulSonuclari.find((/** @type {any} */ k) => k.maddeNo === '11i');
  };
  const TOEFL = { DIL_SINAVI: 'TOEFL_IBT', DIL_PUANI: 78, ...TARIH };

  test('denk puan eşikle karşılaştırılır; yabancı dille eğitimde 85 aranır', () => {
    expect(kosul(TOEFL)).toMatchObject({ gerekli: 65, mevcut: 65, saglandi: true });
    expect(kosul({ ...TOEFL, YABANCI_DIL_BOLUM: true })).toMatchObject({ gerekli: 85, mevcut: 65, saglandi: false });
    expect(kosul({ ...TOEFL, DIL_PUANI: 102, YABANCI_DIL_BOLUM: true }).saglandi).toBe(true);
  });

  test('süresi dolan puan sayılmaz, nedeni ayrıntıda durur', () => {
    const s = kosul({ DIL_SINAVI: 'YDS', DIL_PUANI: 90, DIL_SINAV_TARIHI: '2020-01-01' });
    expect(s).toMatchObject({ mevcut: 0, saglandi: false });
    expect(s.detay).toMatchObject({ beyanKodu: 'DIL_PUANI', dilSinavi: { durum: 'SURESI_DOLMUS', karsilik: 90, gecerlilikSonu: '2025-01-01' } });
  });

  test('geçerlilik yılı kural setinden okunur', () => {
    const ozel = structuredClone(json.dilSinavlari);
    ozel.find((/** @type {any} */ s) => s.kod === 'YDS').gecerlilikYil = 3;
    expect(dilSinaviDegerlendir(ozel, { DIL_SINAVI: 'YDS', DIL_PUANI: 80, ...TARIH }, BASVURU).gecerlilikSonu).toBe('2028-05-01');
  });

  test('dil koşulu varken sınav listesi yoksa kural seti kurulamaz', () => {
    const { dilSinavlari, ...eksik } = json;
    expect(dilSinavlari.length).toBe(20);
    expect(() => KuralSeti.jsondanOlustur(eksik).kosullar('DOCENT', 'MUH')).toThrow(/sınav listesi/);
  });
});
