// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Madde 7 ayrıntıları, tezden üretilen faaliyetler (9d, 10d) ve başlıca eserlerin tarih analizi (13a, 14a).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';

const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(
  JSON.parse(readFileSync(new URL('../frontend/yardimcilar/kuralSeti.json', import.meta.url), 'utf8')),
));
const ADAY = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2012-06-01', docentlikTarihi: '2018-06-01', basvuruTarihi: '2027-05-01' };
/** @param {string} madde @param {Object<string, any>} aday @param {any[]} [faaliyetler] @returns {any} */
const kosul = (madde, aday, faaliyetler = []) =>
  /** @type {any} */ (motor.calistir(faaliyetler, { ...ADAY, ...aday }).toJSON()).kosulSonuclari.find((/** @type {any} */ k) => k.maddeNo === madde);
/** @param {Object<string, any>} beyanlar */
const madde7 = (beyanlar) => kosul('7', { beyanlar });
/** @param {any} sonuc @param {string} no */
const alt = (sonuc, no) => sonuc.altSonuclar.find((/** @type {any} */ a) => a.maddeNo === no);

describe('Madde 7.2: post-doktora', () => {
  const TAM = { POSTDOK_AY: 6, POSTDOK_UNIVERSITE_TURU: 'arastirma', POSTDOK_UNIVERSITE: 'Örnek Üniversitesi' };

  test('en az 6 ay, üniversite türü ve adı birlikte aranır', () => {
    expect(madde7(TAM).saglandi).toBe(true);
    expect(madde7({ ...TAM, POSTDOK_AY: 5 }).saglandi).toBe(false);
    const adsiz = madde7({ ...TAM, POSTDOK_UNIVERSITE: '  ' });
    expect(adsiz.saglandi).toBe(false);
    expect(alt(adsiz, '7.2').detay.detayEksikleri).toEqual([{ kod: 'POSTDOK_UNIVERSITE', neden: 'EKSIK' }]);
  });
});

describe('Madde 7.3: Ar-Ge projesi', () => {
  const TAM = {
    ARGE_PROJESI: true, ARGE_KAYNAK: 'TUBITAK', ARGE_PROJE_ADI: 'Proje', ARGE_ROL: 'yurutucu', ARGE_EKIP: 'A, B',
    ARGE_BASLANGIC: '2024-01-01', ARGE_DURUM: 'devam',
  };
  /** @param {Object<string, any>} degisen */
  const eksikler = (degisen) => alt(madde7({ ...TAM, ...degisen }), '7.3').detay.detayEksikleri;

  test('yürütücü ve araştırmacı sayılır; danışman ve bursiyer sayılmaz', () => {
    for (const rol of ['yurutucu', 'arastirmaci']) expect(madde7({ ...TAM, ARGE_ROL: rol }).saglandi, rol).toBe(true);
    for (const rol of ['danisman', 'bursiyer']) {
      expect(madde7({ ...TAM, ARGE_ROL: rol }).saglandi, rol).toBe(false);
      expect(eksikler({ ARGE_ROL: rol })).toEqual([{ kod: 'ARGE_ROL', neden: 'UYGUN_DEGIL' }]);
    }
  });

  test('bitiş tarihi yalnız tamamlanan projede aranır, başlangıçtan önce ve başvurudan sonra olamaz', () => {
    expect(eksikler({})).toEqual([]);
    expect(eksikler({ ARGE_DURUM: 'tamamlandi' })).toEqual([{ kod: 'ARGE_BITIS', neden: 'EKSIK' }]);
    expect(eksikler({ ARGE_DURUM: 'tamamlandi', ARGE_BITIS: '2023-12-31' })).toEqual([{ kod: 'ARGE_BITIS', neden: 'SIRA' }]);
    expect(eksikler({ ARGE_DURUM: 'tamamlandi', ARGE_BITIS: '2027-05-02' })).toEqual([{ kod: 'ARGE_BITIS', neden: 'ILERI_TARIH' }]);
    expect(eksikler({ ARGE_DURUM: 'tamamlandi', ARGE_BITIS: '2026-01-01' })).toEqual([]);
  });

  test('beyan var ama ayrıntı yoksa sağlanmaz', () => {
    expect(madde7({ ARGE_PROJESI: true }).saglandi).toBe(false);
    expect(alt(madde7({ ARGE_PROJESI: true }), '7.3')).toMatchObject({ mevcut: 0, saglandi: false });
  });
});

describe('Madde 9d, 10d: tezden üretilen faaliyetler', () => {
  /** @param {string} id @param {string} kod @param {Object<string, any>} ozellikler */
  const f = (id, kod, ozellikler) => ({ id, kod, secenek: kod === 'A-1a' ? 'Q1' : null, tarih: '2020-01-01', ozellikler });
  const doktora = { kendiTezinden: true, tezTuru: 'doktora' };
  const yuksekLisans = { kendiTezinden: true, tezTuru: 'yuksekLisans' };

  test.each([['MUH', '9d'], ['MIM_SOS_SAG', '10d']])('%s: iki faaliyet, en az biri doktora tezinden', (temelAlan, madde) => {
    const aday = { kadro: 'DR_OGR_UYESI', temelAlan };
    expect(kosul(madde, aday, [f('a', 'D-1', doktora), f('b', 'D-1', yuksekLisans)])).toMatchObject({ mevcut: 2, saglandi: true });
    expect(kosul(madde, aday, [f('a', 'D-1', yuksekLisans), f('b', 'D-1', yuksekLisans)])).toMatchObject({
      mevcut: 2, saglandi: false, detay: { altSartMevcut: 0, altSartGerekli: 1, altSartTezTuru: 'doktora' },
    });
    expect(kosul(madde, aday, [f('a', 'D-1', doktora), f('b', 'D-1', {})])).toMatchObject({ mevcut: 1, saglandi: false });
  });
});

describe('Madde 13a, 14a: başlıca eserlerin tarih analizi', () => {
  /** @param {string} id @param {string|null} tarih */
  const eser = (id, tarih) => ({ id, kod: 'A-1a', secenek: 'Q1', baslicaEser: true, tarih });
  const PROF = { kadro: 'PROFESOR' };

  test('biri doçentlik sonrası olan üç eser yeter; unvanın alındığı gün sonra sayılır', () => {
    const s = kosul('13a', PROF, [eser('a', '2014-01-01'), eser('b', '2015-01-01'), eser('c', '2018-06-01')]);
    expect(s.saglandi).toBe(true);
    expect(s.detay.tarihAnalizi).toEqual({
      sinir: 'docentlik', sinirTarihi: '2018-06-01',
      eserler: [
        { id: 'a', tarih: '2014-01-01', durum: 'once' }, { id: 'b', tarih: '2015-01-01', durum: 'once' }, { id: 'c', tarih: '2018-06-01', durum: 'sonra' },
      ],
    });
  });

  test('üç eser de önceyse ya da tarihsizse sağlanmaz', () => {
    const s = kosul('13a', PROF, [eser('a', '2014-01-01'), eser('b', '2015-01-01'), eser('c', null)]);
    expect(s).toMatchObject({ mevcut: 3, saglandi: false });
    expect(s.detay.enAzBiriSonraSaglandi).toBe(false);
    expect(s.detay.tarihAnalizi.eserler.map((/** @type {any} */ e) => e.durum)).toEqual(['once', 'once', 'tarihsiz']);
  });
});

describe('zorunlu açıklamalar', () => {
  const kuralSeti = JSON.parse(readFileSync(new URL('../frontend/yardimcilar/kuralSeti.json', import.meta.url), 'utf8'));

  test('dil sınavı dışındaki bütün beyanlarda ayrıntı aranır; 7.2 ve 7.3 dışında açıklama zorunludur', () => {
    for (const k of kuralSeti.kosullar) {
      const kod = k.parametreler.beyanKodu ?? k.parametreler.esikCarpaniBeyan;
      if (!kod || kod === 'DIL_PUANI') continue;
      const detaylar = (k.parametreler.detaylar ?? []).map((/** @type {any} */ d) => d.kod);
      expect(detaylar.length, k.maddeNo).toBeGreaterThan(0);
      expect(detaylar.includes(`${kod}_ACIKLAMA`), k.maddeNo).toBe(!['7.2', '7.3'].includes(k.maddeNo));
    }
  });

  test('Madde 7.1: kuruluş, yayın adı, yayın tarihi ve açıklama', () => {
    const tam = { SANAYI_ISBIRLIGI: true, SANAYI_KURULUS: 'K', SANAYI_YAYIN_ADI: 'Y', SANAYI_YAYIN_TARIHI: '2024-01-01', SANAYI_ISBIRLIGI_ACIKLAMA: 'A' };
    expect(madde7(tam).saglandi).toBe(true);
    for (const kod of Object.keys(tam).slice(1)) expect(madde7({ ...tam, [kod]: '' }).saglandi, kod).toBe(false);
    expect(madde7({ ...tam, SANAYI_YAYIN_TARIHI: '2027-05-02' }).saglandi).toBe(false);
  });

  test('Madde 8: puan yetse de atama süresinin açıklaması yoksa sağlanmaz; puan hesabı değişmez', () => {
    const f = [{ id: 'a', kod: 'A-1b', tarih: '2024-01-01' }];
    const aday = { kadro: 'DR_OGR_YENIDEN', sonAtamaTarihi: '2023-01-01' };
    expect(kosul('8', { ...aday, beyanlar: { ATAMA_YIL: 1 } }, f)).toMatchObject({ gerekli: 25, mevcut: 40, saglandi: false });
    expect(kosul('8', { ...aday, beyanlar: { ATAMA_YIL: 1, ATAMA_YIL_ACIKLAMA: 'Bir yıl' } }, f).saglandi).toBe(true);
  });
});
