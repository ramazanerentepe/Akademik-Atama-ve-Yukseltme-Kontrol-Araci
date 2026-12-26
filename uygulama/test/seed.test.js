// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '../src/utils/hesaplama.js';
import { kuralSetiJsonu } from '../src/services/kuralSetiDonusturucu.js';
import { seedDepolar, seedOku } from './yardimcilar/seedDepolar.js';

const YONTEMLER = ['YAZAR_CARPANLI', 'YAZAR_BOLUMLU', 'MIKTARLI', 'ROL', 'DURUM_CARPANLI', 'EKIP', 'SECENEKLI'];

/** @type {any[]} */
const tablo1 = seedOku('tablo1.json', []);
const kuralSetiSeed = seedOku('kural-seti.json', { kuralSeti: {}, kategoriler: [] });
/** @type {any[]} */
const ek1 = seedOku('ek1.json', []);
/** @type {any[]} */
const tavanlar = seedOku('tavanlar.json', []);
/** @type {any[]} */
const kosullar = seedOku('kosullar.json', []);
/** @type {any[]} */
const baslicaEser = seedOku('baslica-eser.json', []);

/** Tasarım 3.1: kategori → puanlama yöntemi (A–F). */
const A_F_YONTEMLERI = {
  A: 'YAZAR_CARPANLI', B: 'YAZAR_CARPANLI', D: 'YAZAR_CARPANLI', E: 'YAZAR_CARPANLI',
  C: 'YAZAR_BOLUMLU', F: 'YAZAR_BOLUMLU',
};

const A_F_KODLARI = [
  'A-1a', 'A-1b', 'A-1c', 'A-1d', 'A-1e', 'A-1f', 'A-2a', 'A-2b', 'A-2c', 'A-2d', 'A-2e', 'A-2f', 'A-3a', 'A-3b', 'A-3c', 'A-3d',
  'A-4a', 'A-4b', 'A-5', 'A-6', 'B-1', 'B-2', 'B-3', 'B-4', 'C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6', 'C-7',
  'D-1', 'D-2', 'D-3', 'D-4', 'D-5', 'D-6', 'E-1', 'E-2', 'E-3', 'E-4', 'F-1', 'F-2', 'F-3', 'F-4', 'F-5', 'F-6', 'F-7',
];

/** PDF sayfa 11–13'teki G–S kodları, yönetmelikte yazıldığı biçimiyle (69 kod). */
const G_S_KODLARI = [
  'G-1', 'G-2', 'G-3', 'G-4', 'G-5', 'H-1', 'H-2', 'H-3', 'H-4', 'I-1', 'I-2', 'J-1', 'J-2',
  'K-1', 'K-2', 'K-3', 'K-4', 'K-5', 'K-6', 'L-1', 'L-2', 'L-3', 'L-4',
  'M-1', 'M-2', 'M-3', 'M-4', 'M-5', 'M-6', 'M-7', 'M-8', 'N-1', 'N-2', 'N-3', 'N-4',
  'O-1.1', 'O-1.2', 'O-1.3', 'O-1.4', 'O-1.5', 'O-2.1', 'O-2.2', 'O-3', 'O-4', 'O-5', 'O-6.1', 'O-6.2', 'O-6.3',
  'O-7.1', 'O-7.2', 'O-7.3', 'O-7.4', 'O-8', 'O-9', 'O-10', 'O-11', 'O-12',
  'P', 'R-1', 'R-2', 'R-3', 'R-4', 'S-1', 'S-2', 'S-3', 'S-4', 'S-5', 'S-6', 'S-7',
];

/** @param {number} u @param {number} n */
const uluslararasiUlusal = (u, n) => ({ uluslararasi: u, ulusal: n });
/** @param {number} p */
const standart = (p) => ({ standart: p });

/** G–S seçenek puanları, PDF sayfa 11–13 görüntülerinden (ROL türleri hariç). */
const G_S_PUANLARI = {
  'G-1': standart(3), 'G-2': standart(2), 'G-3': standart(1), 'G-4': standart(1), 'G-5': standart(4),
  'H-1': standart(1), 'H-2': { yuksekLisans: 1, doktora: 2 }, 'H-3': standart(3), 'H-4': { yurtDisinda: 10, yurtIcinde: 5 },
  'I-1': { yabanciDil: 8, turkce: 5 }, 'I-2': { yabanciDil: 15, turkce: 10 },
  'J-1': { birUcAy: 10, ucAltiAy: 20, altiAyVeUzeri: 40 }, 'J-2': standart(5),
  'K-5': standart(20), 'K-6': uluslararasiUlusal(4, 2),
  'L-1': { patent: 160, faydaliModel: 60, tasarim: 50 }, 'L-2': { patent: 80, faydaliModel: 30, tasarim: 25 },
  'L-3': uluslararasiUlusal(40, 20), 'L-4': uluslararasiUlusal(40, 20),
  'M-1': uluslararasiUlusal(60, 30), 'M-2': uluslararasiUlusal(50, 25), 'M-3': uluslararasiUlusal(40, 20),
  'M-4': uluslararasiUlusal(15, 8), 'M-5': uluslararasiUlusal(30, 15), 'M-6': uluslararasiUlusal(10, 5),
  'M-7': uluslararasiUlusal(30, 15), 'M-8': uluslararasiUlusal(20, 10),
  'N-1': standart(4), 'N-2': standart(20), 'N-3': standart(10), 'N-4': standart(2),
  'O-1.1': standart(5), 'O-1.2': standart(2), 'O-1.3': standart(5), 'O-1.4': standart(15), 'O-1.5': standart(1),
  'O-2.1': standart(3), 'O-2.2': standart(1), 'O-3': { baskan: 5, uye: 4 }, 'O-4': standart(20),
  'O-5': { kurulBaskani: 20, editor: 15, kurulUyesi: 10 },
  'O-6.1': { editor: 20, editorYardimcisi: 15, editorKuruluUyesi: 12 },
  'O-6.2': { editor: 15, editorYardimcisi: 10, editorKuruluUyesi: 8 },
  'O-6.3': { editor: 6, editorYardimcisi: 4, editorKuruluUyesi: 3 },
  'O-7.1': standart(2), 'O-7.2': standart(2), 'O-7.3': { hakemlikJuri: 5, disDanismanlik: 3, projeIzleyicilik: 2 },
  'O-7.4': standart(1), 'O-8': standart(1), 'O-9': { baskan: 2, uye: 1 }, 'O-10': standart(15),
  'O-11': { kurulBaskani: 10, editor: 8, kurulUyesi: 5 }, 'O-12': { editor: 5, editorYardimcisi: 4, editorKuruluUyesi: 3 },
  P: uluslararasiUlusal(15, 5),
  'R-1': standart(200), 'R-2': { birinci: 150, ikinci: 75 }, 'R-3': standart(80), 'R-4': standart(50),
  'S-1': standart(2), 'S-2': standart(6), 'S-3': standart(5), 'S-4': standart(4), 'S-5': standart(4), 'S-6': standart(1), 'S-7': standart(1),
};

/** K-1…K-4 rol puanları (PDF sayfa 11); bursiyer için en az 6 ay (Tablo 2, K-1…5). */
const K_ROLLERI = {
  'K-1': { koordinatorDanisman: 150, yurutucu: 120, arastirmaci: 60, bursiyer: 30 },
  'K-2': { koordinatorDanisman: 100, yurutucu: 80, arastirmaci: 40, bursiyer: 20 },
  'K-3': { yurutucu: 90, arastirmaci: 45, danisman: 30, bursiyer: 15 },
  'K-4': { yurutucu: 60, arastirmaci: 30, danisman: 20, bursiyer: 10 },
};

/** MIKTARLI türlerin birimi: Tablo 1'deki "(x yıl)", "(x ay)", "(x yarıyıl)", "her ay için" ifadeleri; diğerleri adet. */
const MIKTAR_BIRIMLERI = {
  'G-1': 'adet', 'G-2': 'adet', 'G-3': 'adet', 'G-4': 'adet', 'G-5': 'adet',
  'H-1': 'yariyil', 'K-6': 'ay', 'N-1': 'ay', 'N-2': 'adet', 'N-3': 'adet', 'N-4': 'adet',
  'O-1.1': 'adet', 'O-1.2': 'adet', 'O-1.3': 'adet', 'O-1.4': 'adet', 'O-1.5': 'adet', 'O-2.1': 'yil', 'O-2.2': 'yil',
  'O-3': 'yil', 'O-4': 'adet', 'O-5': 'adet', 'O-6.1': 'yil', 'O-6.2': 'yil', 'O-6.3': 'yil',
  'O-7.1': 'adet', 'O-7.2': 'adet', 'O-7.3': 'adet', 'O-7.4': 'adet', 'O-8': 'yil', 'O-9': 'yil', 'O-10': 'adet',
  'O-11': 'adet', 'O-12': 'yil', P: 'yil',
  'S-1': 'adet', 'S-2': 'yil', 'S-3': 'yil', 'S-4': 'yil', 'S-5': 'yil', 'S-6': 'yil', 'S-7': 'yil',
};

/** Jüri / komite üye sayıları: formda o kadar öğretim üyesi adı istenir (toplantı kararı, Aralık 2026). */
const JURI_UYE_SAYILARI = { 'H-2': { yuksekLisans: 3, doktora: 5 }, 'H-3': { standart: 3 } };

/** En az süre şartı (Tablo 2): K-6 "en az iki ay", N-1 "en az 3 aylık süreklilik". */
const MIN_MIKTARLAR = { 'K-6': 2, 'N-1': 3 };

/**
 * G–S için beklenen yöntem ve parametreler (tasarım 3.1; K-5 ve P için rapordaki karar).
 * @param {string} kod
 * @returns {[string, Object<string, any>]}
 */
function beklenenYontem(kod) {
  if (Object.hasOwn(MIKTAR_BIRIMLERI, kod)) {
    const birim = MIKTAR_BIRIMLERI[/** @type {keyof typeof MIKTAR_BIRIMLERI} */ (kod)];
    if (Object.hasOwn(MIN_MIKTARLAR, kod)) {
      return ['MIKTARLI', { birim, minMiktar: MIN_MIKTARLAR[/** @type {keyof typeof MIN_MIKTARLAR} */ (kod)] }];
    }
    return ['MIKTARLI', { birim }];
  }
  if (Object.hasOwn(K_ROLLERI, kod)) return ['ROL', { roller: K_ROLLERI[/** @type {keyof typeof K_ROLLERI} */ (kod)], bursiyerMinAy: 6 }];
  if (kod.startsWith('L-')) return ['DURUM_CARPANLI', { carpanlar: { basvuru: 0.25, onay: 0.5, tescil: 1, ticari: 2 } }];
  if (kod.startsWith('M-')) return ['EKIP', { ekipCarpani: 0.5 }];
  // Yalnız I-1 ve I-2'de ikinci danışmana yarım puan verilir (Tablo 2, I-1,2); diğerlerinde azaltma yoktur.
  return ['SECENEKLI', {
    ikinciDanismanCarpani: kod.startsWith('I-') ? 0.5 : 1,
    ...(Object.hasOwn(JURI_UYE_SAYILARI, kod) ? { juriUyeSayisi: JURI_UYE_SAYILARI[/** @type {keyof typeof JURI_UYE_SAYILARI} */ (kod)] } : {}),
  }];
}

describe('kural-seti.json', () => {
  test('tek kural seti satırı ve Tablo 1 başlıklarından A–S kategorileri', () => {
    expect(kuralSetiSeed.kuralSeti).toMatchObject({ id: 1, versiyon: 'v1', yururlukTarihi: '2027-04-01' });
    expect(kuralSetiSeed.kuralSeti.ad.length).toBeGreaterThan(0);
    const kategoriler = /** @type {any[]} */ (kuralSetiSeed.kategoriler);
    expect(kategoriler.map((k) => k.kod)).toEqual(
      ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S'],
    );
    expect(kategoriler.map((k) => k.sira)).toEqual(kategoriler.map((_, i) => i + 1));
    for (const k of kategoriler) expect(k.ad.length).toBeGreaterThan(0);
    expect(kategoriler.find((k) => k.kod === 'A').ad).toBe('Uluslararası Çalışmalar');
    expect(kategoriler.find((k) => k.kod === 'F').ad).toBe('Ulusal Kitap');
  });
});

describe('tablo1.json', () => {
  test('Tablo 1: her kod benzersiz, yöntem geçerli, her türün en az bir seçeneği var (ROL hariç)', () => {
    const kodlar = tablo1.map((t) => t.kod);
    expect(kodlar.length).toBeGreaterThan(0);
    expect(new Set(kodlar).size).toBe(kodlar.length);
    const kategoriKodlari = new Set(kuralSetiSeed.kategoriler.map((/** @type {any} */ k) => k.kod));
    const siralar = tablo1.map((t) => t.sira);
    expect(new Set(siralar).size).toBe(siralar.length);

    for (const t of tablo1) {
      expect(YONTEMLER, t.kod).toContain(t.puanlamaYontemi);
      expect(kategoriKodlari.has(t.kategoriKod), t.kod).toBe(true);
      // Alt kodu olmayan P kategorisinin tek türü kategori koduyla aynıdır.
      expect(t.kod === t.kategoriKod || t.kod.startsWith(`${t.kategoriKod}-`), t.kod).toBe(true);
      expect(t.ad.length, t.kod).toBeGreaterThan(0);
      expect(t.ad.length, t.kod).toBeLessThanOrEqual(300);
      expect(typeof t.yontemParametreleri, t.kod).toBe('object');
      expect(t.aciklama === null || (typeof t.aciklama === 'string' && t.aciklama.length > 0), t.kod).toBe(true);
      if (t.puanlamaYontemi !== 'ROL') expect(t.secenekler.length, t.kod).toBeGreaterThan(0);
      const secenekKodlari = t.secenekler.map((/** @type {any} */ s) => s.secenekKodu);
      expect(new Set(secenekKodlari).size, t.kod).toBe(secenekKodlari.length);
      for (const s of t.secenekler) {
        expect(s.secenekKodu.length, t.kod).toBeLessThanOrEqual(30);
        expect(s.etiket.length, t.kod).toBeGreaterThan(0);
        expect(s.etiket.length, t.kod).toBeLessThanOrEqual(100);
        expect(Number.isFinite(s.puan) && s.puan > 0, t.kod).toBe(true);
      }
    }
  });

  test('A–F kodlarının tamamı var', () => {
    const kodlar = new Set(tablo1.map((t) => t.kod));
    for (const k of A_F_KODLARI) expect(kodlar.has(k), k).toBe(true);
    expect(tablo1.filter((t) => 'ABCDEF'.includes(t.kategoriKod))).toHaveLength(A_F_KODLARI.length);
  });

  test('A–F yöntemleri tasarım 3.1 eşlemesine uyar, C ve F yeni baskı çarpanını açıkça taşır', () => {
    for (const t of tablo1.filter((t) => Object.hasOwn(A_F_YONTEMLERI, t.kategoriKod))) {
      expect(t.puanlamaYontemi, t.kod).toBe(A_F_YONTEMLERI[/** @type {keyof typeof A_F_YONTEMLERI} */ (t.kategoriKod)]);
      if (t.puanlamaYontemi === 'YAZAR_BOLUMLU') expect(t.yontemParametreleri, t.kod).toEqual({ yeniBaskiCarpani: 0.5 });
      else expect(t.yontemParametreleri, t.kod).toEqual({});
    }
  });

  test('çok puanlı hücreler ayrı seçeneklerdir (PDF sayfa 9–11)', () => {
    /** @param {string} kod */
    const puanlar = (kod) =>
      Object.fromEntries(tablo1.find((t) => t.kod === kod).secenekler.map((/** @type {any} */ s) => [s.secenekKodu, s.puan]));
    expect(puanlar('A-1a')).toEqual({ yuzde10: 90, Q1: 60 });
    expect(puanlar('A-1e')).toEqual({ 'Q1-tamMetin': 25, 'Q1-ozet': 13, 'Q2-tamMetin': 15, 'Q2-ozet': 8 });
    expect(puanlar('A-2e')).toEqual({ 'Q3-tamMetin': 15, 'Q3-ozet': 8, 'Q4-tamMetin': 10, 'Q4-ozet': 5 });
    expect(puanlar('B-1')).toEqual({ tamMetin: 13, davetli: 15 });
    expect(puanlar('C-4')).toEqual({ bkciScopus: 30, ecmPqecJstorDoab: 20, digerIndeks: 10 });
    expect(puanlar('C-7')).toEqual({ bkciScopus: 15, ecmPqecJstorDoab: 8, digerIndeks: 5 });
  });

  test('Tablo 2 açıklamaları ilgili koda bağlanır', () => {
    /** @param {string} kod */
    const aciklama = (kod) => tablo1.find((t) => t.kod === kod).aciklama;
    expect(aciklama('A-1a')).toContain('Journal Citation Report');
    expect(aciklama('A-1e')).toContain('proceeding');
    expect(aciklama('C-1')).toContain('Genişletilmiş yeni baskılar için puanın yarısı alınır.');
    expect(aciklama('F-7')).toContain('Genişletilmiş yeni baskılar için puanın yarısı alınır.');
    expect(aciklama('B-2')).toContain('en fazla 2 adet bildirisi');
    expect(aciklama('D-3')).toContain('Çeviri makaleler bu kapsamda değerlendirilmez.');
    expect(aciklama('D-2')).toBeNull();
    expect(aciklama('A-6')).toBeNull();
  });

  test('G–S kodlarının tamamı PDF sırasıyla var (69 kod, Tablo 1 toplamı 117)', () => {
    const gs = tablo1.filter((t) => !'ABCDEF'.includes(t.kategoriKod));
    expect(gs.map((t) => t.kod)).toEqual(G_S_KODLARI);
    expect(gs.map((t) => t.sira)).toEqual(G_S_KODLARI.map((_, i) => A_F_KODLARI.length + i + 1));
    expect(tablo1).toHaveLength(117);
    expect(tablo1.find((t) => t.kod === 'P')?.kategoriKod).toBe('P');
    expect(tablo1.find((t) => t.kod === 'O-6.2')?.kategoriKod).toBe('O');
  });

  test('G–S yöntemleri ve parametreleri yönetmelikteki değerleri açıkça taşır', () => {
    for (const kod of G_S_KODLARI) {
      const t = tablo1.find((x) => x.kod === kod);
      const [yontem, parametreler] = beklenenYontem(kod);
      expect(t?.puanlamaYontemi, kod).toBe(yontem);
      expect(t?.yontemParametreleri, kod).toEqual(parametreler);
      if (yontem === 'ROL') expect(t?.secenekler, kod).toEqual([]);
    }
  });

  test('G–S seçenek puanları PDF sayfa 11–13 ile birebir', () => {
    for (const [kod, beklenen] of Object.entries(G_S_PUANLARI)) {
      const t = tablo1.find((x) => x.kod === kod);
      const puanlar = Object.fromEntries((t?.secenekler ?? []).map((/** @type {any} */ s) => [s.secenekKodu, s.puan]));
      expect(puanlar, kod).toEqual(beklenen);
    }
    expect(Object.keys(G_S_PUANLARI).length + Object.keys(K_ROLLERI).length).toBe(G_S_KODLARI.length);
  });

  test('G–S Tablo 2 açıklamaları ilgili koda bağlanır', () => {
    /** @param {string} kod */
    const aciklama = (kod) => tablo1.find((t) => t.kod === kod)?.aciklama;
    for (const k of ['G-1', 'G-5']) expect(aciklama(k)).toContain('aynı yayında birden fazla yapılan atıf tek atıf');
    expect(aciklama('H-1')).toContain('en fazla 20 puan alabilir');
    for (const k of ['I-1', 'I-2']) expect(aciklama(k)).toBe('İkinci tez danışmanlarına puanın yarısı verilir.');
    for (const k of ['K-1', 'K-3', 'K-5']) expect(aciklama(k)).toContain('en az 6 ay görev yapılmış olmalıdır');
    expect(aciklama('K-3')).toContain('TÜBİTAK (ARDEB ve TEYDEB)');
    expect(aciklama('K-6')).toContain('Araştırmalar ay üzerinden değerlendirilir.');
    for (const k of ['L-1', 'L-4']) expect(aciklama(k)).toContain('Ticarileşmişse tam puanın 2 katı');
    for (const k of ['M-2', 'M-8']) expect(aciklama(k)).toContain('ekip üyesinin herbiri Tablo 1’deki puanın yarısını alır');
    expect(aciklama('M-3')).toContain('ödül/mansiyon alan ekip yürütücüsü/üyesi');
    expect(aciklama('M-2')).not.toContain('ödül/mansiyon alan ekip yürütücüsü/üyesi');
    expect(aciklama('N-3')).toContain('en fazla 4 adet faaliyet');
    expect(aciklama('N-4')).toContain('en fazla 10 adet faaliyet');
    for (const k of ['O-1.1', 'O-1.5', 'O-7.1', 'O-7.4']) expect(aciklama(k)).toContain('her yıl en fazla 10 adet');
    for (const k of ['O-5', 'O-11']) expect(aciklama(k)).toBe('Her toplantı için yalnızca bir görevden puan alınır.');
    expect(aciklama('P')).toContain('sürekli bilim kurulu üyeliği');
    expect(aciklama('R-2')).toContain('bilimsel jürili ve devlet kurumlarınca');
    expect(aciklama('R-4')).toContain('bilim jürisi kurularak');
    expect(aciklama('S-1')).toBe('İncelenmek üzere kendisine gönderilmiş olan akademik dosya incelemesi');
    for (const k of ['J-1', 'J-2', 'N-2', 'O-2.1', 'O-3', 'O-6.1', 'O-12', 'S-2', 'S-4']) expect(aciklama(k), k).toBeNull();
  });
});

/** PDF sayfa 17, Tablo 3: [yazarSayisiMin, yazarSayisiMax, ilkIsim, digerleri]. */
const TABLO_3 = [
  [1, 1, 1, null], [2, 2, 0.95, 0.75], [3, 3, 0.75, 0.5], [4, 4, 0.65, 0.4], [5, 5, 0.55, 0.3],
  [6, 6, 0.5, 0.25], [7, 7, 0.48, 0.22], [8, 8, 0.45, 0.2], [9, 9, 0.43, 0.18], [10, 10, 0.41, 0.16],
  [11, 99, 0.15, 0.05], [100, null, 0.1, 0.01],
];

describe('ek1.json', () => {
  test('Ek-1 Tablo 3 ile birebir (PDF sayfa 17)', async () => {
    expect(ek1.map((s) => [s.yazarSayisiMin, s.yazarSayisiMax, s.ilkIsim, s.digerleri])).toEqual(TABLO_3);
    for (const s of ek1) expect(Object.keys(s).sort()).toEqual(['digerleri', 'ilkIsim', 'yazarSayisiMax', 'yazarSayisiMin']);

    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    expect(ks.ek1Carpani(4, 2)).toBe(0.4);
    expect(ks.ek1Carpani(50, 1)).toBe(0.15);
    expect(ks.ek1Carpani(120, 3)).toBe(0.01);
    expect(ks.ek1Carpani(1, 1)).toBe(1);
    expect(ks.ek1Carpani(10, 10)).toBe(0.16);
    expect(ks.ek1Carpani(11, 1)).toBe(0.15);
    expect(ks.ek1Carpani(99, 99)).toBe(0.05);
    expect(ks.ek1Carpani(100, 1)).toBe(0.1);
    // Tek yazarlı satırda "diğerleri" yoktur ("-").
    expect(() => ks.ek1Carpani(1, 2)).toThrow('Ek-1 çarpanı tanımsız');
  });
});

const KADROLAR = ['DR_OGR_UYESI', 'DR_OGR_YENIDEN', 'DOCENT', 'PROFESOR'];

/** Tavan tipi → hesaplama paketindeki sınıf ve açıkça yazılması gereken parametre adları. */
const TAVAN_TIPLERI = {
  KATEGORI: ['KategoriTavani', ['pencereYil', 'ustSinir']],
  ORANSAL: ['OransalTavan', ['oran']],
  DONEMSEL_ADET: ['DonemselAdetTavani', ['donem', 'maxAdet']],
  TOPLAM_ADET: ['ToplamAdetTavani', ['maxAdet']],
  GRUP_ADET: ['GrupAdetTavani', ['grupAlani', 'maxAdet']],
  MUKERRER_ESER: ['MukerrerEserKurali', []],
  MUKERRER_ATIF: ['MukerrerAtifKurali', []],
};

/** "O-1, 7" satırındaki hakemlik kodları (Tablo 2, PDF sayfa 16). */
const O_HAKEMLIK_KODLARI = ['O-1.1', 'O-1.2', 'O-1.3', 'O-1.4', 'O-1.5', 'O-7.1', 'O-7.2', 'O-7.3', 'O-7.4'];

/**
 * Tablo 1 başlıkları, Tablo 2 ve Madde 8'deki üst sınırlar, uygulama sırasıyla.
 * Adet ve grup sınırları önce, toplam puan sınırları sonra gelir; Madde 8 sınırlarından sonra mükerrer eser ve
 * atıf kuralları gelir (motor bu eleyen kuralları sıradan bağımsız olarak hepsinden önce uygular).
 * Son alan açıklamada geçmesi gereken kaynak atfıdır.
 */
const BEKLENEN_TAVANLAR = [
  ['GRUP_ADET', { kategoriler: ['B', 'E'] }, { grupAlani: 'toplanti', maxAdet: 2 }, null, '(Tablo 2, B, E)'],
  ['GRUP_ADET', { kodlar: ['O-5', 'O-11'] }, { grupAlani: 'toplanti', maxAdet: 1 }, null, '(Tablo 2, O-5, 11)'],
  ['DONEMSEL_ADET', { kodlar: ['N-3'] }, { maxAdet: 4, donem: 'yil' }, null, '(Tablo 2, N-3)'],
  ['TOPLAM_ADET', { kodlar: ['N-4'] }, { maxAdet: 10 }, null, '(Tablo 2, N-4)'],
  ['DONEMSEL_ADET', { kodlar: O_HAKEMLIK_KODLARI }, { maxAdet: 10, donem: 'yil' }, null, '(Tablo 2, O-1, 7)'],
  ['KATEGORI', { kodlar: ['H-1'] }, { ustSinir: 20, pencereYil: 2, haricKadrolar: ['DR_OGR_YENIDEN'] }, null, '(Tablo 2, H-1)'],
  ['KATEGORI', { kategoriler: ['O'] }, { ustSinir: 100, pencereYil: null }, null, '(Tablo 1, O başlığı)'],
  ['ORANSAL', { kategoriler: ['G'] }, { oran: 0.2 }, null, '(Tablo 1 ve Tablo 2, G başlığı)'],
  ['KATEGORI', { kodlar: ['H-1'] }, { ustSinir: 5, pencereYil: null }, 'DR_OGR_YENIDEN', '(Madde 8)'],
  ['KATEGORI', { kodlar: ['G-1', 'G-2'] }, { ustSinir: 5, pencereYil: null }, 'DR_OGR_YENIDEN', '(Madde 8)'],
  // Ek-2 md. 1 (s. 17), Tablo 2 B, E (s. 14) ve M (s. 15): aynı eser bir kez puanlanır.
  ['MUKERRER_ESER', { kodlar: ['M-1', 'M-2', 'M-3', 'M-4', 'M-5', 'M-8'], kategoriler: ['A', 'B', 'C', 'D', 'E', 'F'] }, {}, null, '(Tablo 2, B, E, M; Ek-2 md. 1)'],
  // Tablo 2, G (s. 15): aynı yayındaki birden çok atıf tek atıf sayılır.
  ['MUKERRER_ATIF', { kategoriler: ['G'] }, {}, null, '(Tablo 2, G)'],
];

describe('tavanlar.json', () => {
  test('Tablo 1 başlıkları, Tablo 2 ve Madde 8 üst sınırları uygulama sırasıyla', () => {
    expect(tavanlar.map((t) => [t.tip, t.kapsam, t.parametreler, t.kadro])).toEqual(
      BEKLENEN_TAVANLAR.map(([tip, kapsam, parametreler, kadro]) => [tip, kapsam, parametreler, kadro]),
    );
    tavanlar.forEach((t, i) => expect(t.aciklama, t.aciklama).toContain(BEKLENEN_TAVANLAR[i][4]));
  });

  test('her tavan kaydı geçerli alanlar taşır, kapsamı boş değildir ve tablo1 kodlarına başvurur', () => {
    const kodlar = new Set(tablo1.map((t) => t.kod));
    const kategoriKodlari = new Set(kuralSetiSeed.kategoriler.map((/** @type {any} */ k) => k.kod));
    expect(tavanlar.length).toBeGreaterThan(0);
    for (const t of tavanlar) {
      expect(Object.keys(t).sort(), t.aciklama).toEqual(['aciklama', 'kadro', 'kapsam', 'parametreler', 'tip']);
      expect(Object.hasOwn(TAVAN_TIPLERI, t.tip), t.aciklama).toBe(true);
      const [, parametreAdlari] = TAVAN_TIPLERI[/** @type {keyof typeof TAVAN_TIPLERI} */ (t.tip)];
      const { haricKadrolar = [], ...parametreler } = t.parametreler;
      expect(Object.keys(parametreler).sort(), t.aciklama).toEqual(parametreAdlari);
      for (const kadro of haricKadrolar) expect(KADROLAR, t.aciklama).toContain(kadro);
      expect(t.kadro === null || KADROLAR.includes(t.kadro), t.aciklama).toBe(true);
      expect(t.aciklama.length).toBeGreaterThan(0);
      expect(t.aciklama.length, t.aciklama).toBeLessThanOrEqual(255);
      expect(t.aciklama, t.aciklama).toMatch(/\((Tablo [12]|Madde 8)/);
      expect(Object.keys(t.kapsam).every((k) => k === 'kodlar' || k === 'kategoriler'), t.aciklama).toBe(true);
      const kapsamKodlari = t.kapsam.kodlar ?? [];
      const kapsamKategorileri = t.kapsam.kategoriler ?? [];
      expect(kapsamKodlari.length + kapsamKategorileri.length, t.aciklama).toBeGreaterThan(0);
      for (const k of kapsamKodlari) expect(kodlar.has(k), k).toBe(true);
      for (const k of kapsamKategorileri) expect(kategoriKodlari.has(k), k).toBe(true);
    }
  });

  test('her tavan kaydı hesaplama paketinde doğru sınıfla ve parametrelerle kurulur', async () => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    expect(ks.tavanlar).toHaveLength(tavanlar.length);
    ks.tavanlar.forEach((/** @type {any} */ nesne, i) => {
      const kayit = tavanlar[i];
      const [sinifAdi] = TAVAN_TIPLERI[/** @type {keyof typeof TAVAN_TIPLERI} */ (kayit.tip)];
      expect(nesne.constructor.name, kayit.aciklama).toBe(sinifAdi);
      for (const [ad, deger] of Object.entries(kayit.parametreler)) expect(nesne[ad], `${kayit.aciklama} ${ad}`).toEqual(deger);
      expect(nesne.kadro).toBe(kayit.kadro);
      expect(nesne.aciklama).toBe(kayit.aciklama);
      expect(nesne.kapsam.kodlar.size + nesne.kapsam.kategoriler.size, kayit.aciklama).toBeGreaterThan(0);
    });
  });
});

describe('seedDepolar', () => {
  test('id atanmış bellekDepo satırları kurar', async () => {
    const satirlar = await seedDepolar().kuralSeti.satirlari();
    expect(satirlar.kuralSeti.id).toBe(1);
    expect(satirlar.kategoriler[0]).toMatchObject({ id: 1, kuralSetiId: 1, kod: 'A' });
    const a1a = satirlar.faaliyetTurleri.find((/** @type {any} */ t) => t.kod === 'A-1a');
    expect(a1a).toMatchObject({ kuralSetiId: 1, kategoriKod: 'A', aktif: true });
    expect(typeof a1a.id).toBe('number');
    expect(a1a.secenekler[0]).toMatchObject({ faaliyetTuruId: a1a.id, sira: 1, secenekKodu: 'yuzde10' });
    const secenekIdleri = satirlar.faaliyetTurleri.flatMap((/** @type {any} */ t) => t.secenekler.map((/** @type {any} */ s) => s.id));
    expect(new Set(secenekIdleri).size).toBe(secenekIdleri.length);
  });

  test('seed kural seti hesaplama paketinde kurulur', async () => {
    const json = kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari());
    const ks = KuralSeti.jsondanOlustur(json);
    for (const t of tablo1) expect(ks.faaliyetTuru(t.kod), t.kod).not.toBeNull();
    expect(ks.faaliyetTuru('C-1')?.puan('bkciScopus')).toBe(60);
  });

  test('elle hesaplanmış senaryo: A, B, C, D, E, F kategorilerinden birer faaliyet', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));

    const senaryolar = [
      // [faaliyet, beklenen puan, elle hesap]
      [{ id: 'a1', kod: 'A-1a', secenek: 'yuzde10' }, 90], // %10'luk dilim, tek yazar: 90 × 1,00
      [{ id: 'a2', kod: 'A-1a', secenek: 'Q1' }, 60], // Q1, tek yazar: 60 × 1,00
      [{ id: 'a3', kod: 'A-2e', secenek: 'Q4-ozet' }, 5], // Q4 bildiri özeti: 5 × 1,00
      [{ id: 'b1', kod: 'B-1', secenek: 'davetli' }, 15], // davetli konuşmacı: 15 × 1,00
      [{ id: 'c1', kod: 'C-1', secenek: 'ecmPqecJstorDoab', yazarSayisi: 3, yazarSirasi: 2 }, 10], // 30 ÷ 3
      [{ id: 'c2', kod: 'C-4', secenek: 'bkciScopus', yazarSayisi: 2, ozellikler: { yeniBaski: true } }, 7.5], // 30 ÷ 2 × 0,5
      [{ id: 'd1', kod: 'D-1' }, 20], // tek seçenek, tek yazar: 20 × 1,00
      [{ id: 'e1', kod: 'E-3' }, 6], // poster tam metin: 6 × 1,00
      [{ id: 'f1', kod: 'F-1', yazarSayisi: 4, yazarSirasi: 4 }, 5], // 20 ÷ 4
      [{ id: 'f2', kod: 'F-6', ozellikler: { yeniBaski: true } }, 4], // 8 ÷ 1 × 0,5
    ];
    const rapor = motor.calistir(senaryolar.map(([f]) => f), {
      kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01',
    });
    expect(rapor.uyarilar).toEqual([]);
    const hamPuanlar = Object.fromEntries(rapor.liste.map((pf) => [pf.id, pf.hamPuan]));
    expect(hamPuanlar).toEqual(Object.fromEntries(senaryolar.map(([f, puan]) => [/** @type {any} */ (f).id, puan])));
  });

  test('elle hesaplanmış senaryo: G–S kategorilerinden faaliyetler (ham puan, tavan öncesi)', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));

    const senaryolar = [
      // [faaliyet, beklenen ham puan, elle hesap]
      [{ id: 'g1', kod: 'G-1', miktar: 60 }, 180], // 60 atıf × 3 (G tavanı ham puanı değiştirmez)
      [{ id: 'g5', kod: 'G-5', miktar: 2 }, 8], // patente 2 atıf × 4
      [{ id: 'h1', kod: 'H-1', miktar: 26 }, 26], // 26 ders-yarıyıl × 1 (20 tavanı ham puanı değiştirmez)
      [{ id: 'h2', kod: 'H-2', secenek: 'doktora' }, 2], // doktora jüri üyeliği
      [{ id: 'h4', kod: 'H-4', secenek: 'yurtDisinda' }, 10], // yurt dışında yabancı dilde ders
      [{ id: 'i1', kod: 'I-1', secenek: 'turkce', ozellikler: { ikinciDanisman: true } }, 2.5], // 5 × 0,5
      [{ id: 'i2', kod: 'I-2', secenek: 'yabanciDil' }, 15], // yabancı dilde doktora tezi
      [{ id: 'j1', kod: 'J-1', secenek: 'ucAltiAy' }, 20], // 3–6 ay burs
      [{ id: 'k1', kod: 'K-3', ozellikler: { rol: 'arastirmaci' } }, 45], // tasarım 5.1: roller.arastirmaci
      [{ id: 'k2', kod: 'K-1', miktar: 5, ozellikler: { rol: 'bursiyer' } }, 0], // bursiyer 5 ay < 6 ay
      [{ id: 'k3', kod: 'K-1', miktar: 6, ozellikler: { rol: 'bursiyer' } }, 30], // bursiyer 6 ay → 30
      [{ id: 'k4', kod: 'K-2', ozellikler: { rol: 'koordinatorDanisman' } }, 100], // koordinatör-danışman
      [{ id: 'k5', kod: 'K-5' }, 20], // TÜBİTAK öğrenci projesi danışmanlığı
      [{ id: 'k6', kod: 'K-6', secenek: 'uluslararasi', miktar: 3 }, 12], // 3 ay × 4
      [{ id: 'k7', kod: 'K-6', secenek: 'ulusal', miktar: 1 }, 0], // 1 ay < en az 2 ay → 0
      [{ id: 'k8', kod: 'K-6', secenek: 'ulusal', miktar: 2 }, 4], // 2 ay × 2, sınırda puanlanır
      [{ id: 'l1', kod: 'L-2', secenek: 'patent', ozellikler: { durum: 'basvuru' } }, 20], // tasarım 5.1: 80 × ¼
      [{ id: 'l2', kod: 'L-1', secenek: 'faydaliModel', ozellikler: { durum: 'ticari' } }, 120], // 60 × 2
      [{ id: 'l3', kod: 'L-3', secenek: 'ulusal', ozellikler: { durum: 'onay' } }, 10], // 20 × ½
      [{ id: 'm1', kod: 'M-1', secenek: 'uluslararasi', ozellikler: { ekip: true } }, 30], // 60 × 0,5
      [{ id: 'm2', kod: 'M-4', secenek: 'ulusal' }, 8], // ulusal sergileme, bireysel
      [{ id: 'n1', kod: 'N-1', miktar: 6 }, 24], // 6 ay × 4
      [{ id: 'n3', kod: 'N-1', miktar: 2 }, 0], // 2 ay < en az 3 ay → 0
      [{ id: 'n2', kod: 'N-4', miktar: 3 }, 6], // 3 bilirkişilik × 2
      [{ id: 'o1', kod: 'O-1.1', miktar: 10 }, 50], // 10 hakemlik × 5
      [{ id: 'o2', kod: 'O-6.1', secenek: 'editorYardimcisi', miktar: 2 }, 30], // 2 yıl × 15
      [{ id: 'o3', kod: 'O-7.3', secenek: 'projeIzleyicilik', miktar: 2 }, 4], // 2 dönem × 2
      [{ id: 'o4', kod: 'O-9', secenek: 'baskan', miktar: 3 }, 6], // 3 yıl × 2
      [{ id: 'p1', kod: 'P', secenek: 'uluslararasi', miktar: 3 }, 45], // 3 yıl × 15
      [{ id: 'r1', kod: 'R-1' }, 200], // uluslararası periyodik jürili ödül
      [{ id: 'r2', kod: 'R-4' }, 50], // ulusal ödül
      [{ id: 's1', kod: 'S-1', miktar: 5 }, 10], // 5 jüri üyeliği × 2
      [{ id: 's2', kod: 'S-2', miktar: 4 }, 24], // 4 yıl × 6
    ];
    const rapor = motor.calistir(senaryolar.map(([f]) => f), {
      kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01',
    });
    expect(rapor.uyarilar).toEqual([]);
    const hamPuanlar = Object.fromEntries(rapor.liste.map((pf) => [pf.id, pf.hamPuan]));
    expect(hamPuanlar).toEqual(Object.fromEntries(senaryolar.map(([f, puan]) => [/** @type {any} */ (f).id, puan])));
  });

  /**
   * Seed kural setiyle motor kurar. G tavanının eşiği seed koşullarındaki referans toplamdır
   * (Doçentlik, Mühendislik: Madde 11h, 650).
   */
  async function seedMotoru() {
    return new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
  }

  /**
   * @param {any} rapor
   * @returns {Object<string, number>}
   */
  const puanlar = (rapor) => Object.fromEntries(rapor.liste.map((/** @type {any} */ pf) => [pf.id, pf.puan]));

  test('tasarım 5.1 senaryoları gerçek Ek-1 ve tavanlarla', async () => {
    const motor = await seedMotoru();
    const rapor = motor.calistir([
      { id: 'e3', kod: 'E-3', yazarSayisi: 4, yazarSirasi: 2 }, // 6 × 0,40 = 2,40 (tasarımdaki 0,50 tahmini yerine Tablo 3)
      { id: 'g1', kod: 'G-1', miktar: 60 }, // 60 × 3 = 180 → 650 × %20 = 130
      { id: 'h1', kod: 'H-1', miktar: 26, tarih: '2026-01-15' }, // son 2 yılda 26 → 20
    ], { kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01' });
    expect(rapor.uyarilar).toEqual([]);
    expect(puanlar(rapor)).toEqual({ e3: 2.4, g1: 130, h1: 20 });
    expect(rapor.liste.find((pf) => pf.id === 'g1')?.notlar).toEqual([`${tavanlar[7].aciklama}: 180 → 130`]);
  });

  test('elle hesaplanmış senaryo: Tablo 2 adet, grup ve bölüm tavanları', async () => {
    const motor = await seedMotoru();
    const senaryolar = [
      // [faaliyet, tavan sonrası puan, elle hesap]
      [{ id: 'h1', kod: 'H-1', miktar: 3, tarih: '2024-01-10' }, 0], // son 2 yıl dışında
      [{ id: 'h2', kod: 'H-1', miktar: 12, tarih: '2026-10-01' }, 12], // pencerede, 20'nin altında
      [{ id: 'b1', kod: 'B-1', secenek: 'tamMetin', ozellikler: { toplanti: 'ICC' } }, 13],
      [{ id: 'b2', kod: 'B-1', secenek: 'davetli', ozellikler: { toplanti: 'ICC' } }, 15],
      [{ id: 'b3', kod: 'B-1', secenek: 'tamMetin', ozellikler: { toplanti: 'ICC' } }, 0], // aynı toplantıdan 3. bildiri
      [{ id: 'b4', kod: 'B-1', secenek: 'tamMetin', ozellikler: { toplanti: 'ECC' } }, 13], // başka toplantı
      [{ id: 'e1', kod: 'E-2', ozellikler: { toplanti: 'UMK' } }, 5],
      [{ id: 'e2', kod: 'E-2', ozellikler: { toplanti: 'UMK' } }, 5],
      [{ id: 'e3', kod: 'E-2', ozellikler: { toplanti: 'UMK' } }, 0], // aynı ulusal toplantıdan 3. bildiri
      [{ id: 'n1', kod: 'N-3', miktar: 5, tarih: '2026-03-01' }, 40], // 2026'da 5 faaliyetin 4'ü: 50 → 40
      [{ id: 'n2', kod: 'N-3', miktar: 1, tarih: '2025-03-01' }, 10], // 2025 ayrı yıl
      [{ id: 'n3', kod: 'N-4', miktar: 8 }, 16], // 8 bilirkişilik × 2
      [{ id: 'n4', kod: 'N-4', miktar: 4 }, 4], // toplam 10'dan kalan 2 adet: 8 × 2/4
      [{ id: 'o1', kod: 'O-1.1', miktar: 8, tarih: '2026-02-01' }, 40], // 8 hakemlik × 5
      [{ id: 'o2', kod: 'O-7.4', miktar: 4, tarih: '2026-06-01' }, 2], // 2026'da kalan 2 hakemlik: 4 × 2/4
      [{ id: 'o3', kod: 'O-1.2', miktar: 3, tarih: '2025-05-01' }, 6], // 2025 ayrı yıl: 3 × 2
      [{ id: 'o4', kod: 'O-5', secenek: 'kurulBaskani', ozellikler: { toplanti: 'ICC' } }, 20],
      [{ id: 'o5', kod: 'O-5', secenek: 'editor', ozellikler: { toplanti: 'ICC' } }, 0], // aynı toplantıda ikinci görev
      [{ id: 'o6', kod: 'O-4' }, 20], // O toplamı 40 + 2 + 6 + 20 + 0 + 20 = 88
      [{ id: 'o7', kod: 'O-10' }, 12], // O ≤ 100: 15 → 12
    ];
    const rapor = motor.calistir(senaryolar.map(([f]) => f), {
      kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01',
    });
    expect(rapor.uyarilar).toEqual([]);
    expect(puanlar(rapor)).toEqual(Object.fromEntries(senaryolar.map(([f, puan]) => [/** @type {any} */ (f).id, puan])));
  });

  test('Madde 8 tavanları yalnız yeniden atamada uygulanır', async () => {
    const motor = await seedMotoru();
    const faaliyetler = [
      { id: 'h1', kod: 'H-1', miktar: 8, tarih: '2026-09-01' }, // 8 → yeniden atamada 5
      { id: 'g1', kod: 'G-1', miktar: 2 }, // 6 → G-1 + G-2 ≤ 5
      { id: 'g2', kod: 'G-2', miktar: 2 }, // 4 → kalan 0
    ];
    const aday = { temelAlan: 'MUH', basvuruTarihi: '2027-05-01' };
    const yeniden = motor.calistir(faaliyetler, { ...aday, kadro: 'DR_OGR_YENIDEN' });
    expect(puanlar(yeniden)).toEqual({ h1: 5, g1: 5, g2: 0 });
    expect(yeniden.liste.find((pf) => pf.id === 'h1')?.notlar).toEqual([`${tavanlar[8].aciklama}: 8 → 5`]);
    // Doçentlikte Madde 8 sınırları yoktur; G toplamı 650 × %20 = 130'un altındadır.
    expect(puanlar(motor.calistir(faaliyetler, { ...aday, kadro: 'DOCENT' }))).toEqual({ h1: 8, g1: 6, g2: 4 });
  });
});

const TEMEL_ALANLAR = ['MUH', 'MIM_SOS_SAG'];
const KOSUL_TIPLERI = {
  MIN_PUAN: 'MinPuanKosulu',
  MIN_ADET: 'MinAdetKosulu',
  IKAMELI_PUAN: 'IkameliPuanKosulu',
  BEYAN: 'BeyanKosulu',
  BIRINDEN_BIRI: 'BirindenBiriKosulu',
  BASLICA_ESER: 'BaslicaEserKosulu',
};

/**
 * Mesaj şablonları: sayıdan sonra ek gerektirmez. Adet koşullarında "puan" yerine "faaliyet sayısı",
 * süre beyanlarında birim yazılır; onay beyanı ve seçenekli koşul sayı göstermez.
 */
const SABLONLAR = {
  puan: 'Bu koşul için gerekli puan {gerekli}, mevcut puanınız {mevcut}.',
  adet: 'Bu koşul için gerekli faaliyet sayısı {gerekli}, mevcut faaliyet sayınız {mevcut}.',
  ay: 'Bu koşul için gerekli süre {gerekli} ay, beyan ettiğiniz süre {mevcut} ay.',
  yil: 'Bu koşul için gerekli süre {gerekli} yıl, beyan ettiğiniz süre {mevcut} yıl.',
  beyan: 'Bu koşul için gerekli beyan yapılmamış.',
  secenek: 'Bu koşul için seçeneklerden en az biri sağlanmalıdır.',
};

/** Sayısal beyanların birimi (şablon seçimi). */
const SAYISAL_BEYAN_SABLONU = { DIL_PUANI: 'puan', POSTDOK_AY: 'ay', DOCENTLIK_SONRASI_CALISMA_YIL: 'yil' };

/** @param {any} k */
function beklenenSablon(k) {
  if (k.tip === 'MIN_PUAN' || k.tip === 'IKAMELI_PUAN') return SABLONLAR.puan;
  if (k.tip === 'MIN_ADET' || k.tip === 'BASLICA_ESER') return SABLONLAR.adet;
  if (k.tip === 'BIRINDEN_BIRI') return SABLONLAR.secenek;
  if (k.parametreler.beklenen.min === undefined) return SABLONLAR.beyan;
  return SABLONLAR[SAYISAL_BEYAN_SABLONU[/** @type {keyof typeof SAYISAL_BEYAN_SABLONU} */ (k.parametreler.beyanKodu)]];
}

const A4 = ['A-1a', 'A-1b', 'A-2a', 'A-2b'];
const A_G_KLM = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'M'];
const KLM = ['K', 'L', 'M'];
const B_F = ['B', 'C', 'D', 'E', 'F'];
/** Madde 2.6: en az 65, tamamen yabancı dille eğitim yapılan bölümde 85. */
const DIL = { beyanKodu: 'DIL_PUANI', dilSinavi: true, beklenen: { min: 65, alternatif: { beyanKodu: 'YABANCI_DIL_BOLUM', esit: true, min: 85 } } };
/** @param {string} beyanKodu */
const onay = (beyanKodu) => ({ beyanKodu, beklenen: { esit: true }, detaylar: [{ kod: `${beyanKodu}_ACIKLAMA` }] });

/**
 * @param {string} maddeNo @param {string} tip @param {boolean} tuketir @param {Object<string, any>} parametreler
 * @param {{referansToplam?: boolean, altlar?: any[]}} [ek]
 */
const kosul = (maddeNo, tip, tuketir, parametreler, ek = {}) =>
  ({ maddeNo, tip, tuketir, parametreler, referansToplam: ek.referansToplam ?? false, altlar: ek.altlar ?? [] });
/** @param {string} maddeNo @param {Object<string, any>} parametreler */
const alt = (maddeNo, parametreler) => ({ maddeNo, tip: 'BEYAN', parametreler });

/** Madde 7: 7.1, 7.2 ve 7.3'ten biri (yeniden atama hariç her kadroda). */
const MADDE_7 = kosul('7', 'BIRINDEN_BIRI', false, {}, {
  altlar: [
    alt('7.1', {
      ...onay('SANAYI_ISBIRLIGI'),
      detaylar: [
        { kod: 'SANAYI_KURULUS' }, { kod: 'SANAYI_YAYIN_ADI' }, { kod: 'SANAYI_YAYIN_TARIHI', tarih: true }, { kod: 'SANAYI_ISBIRLIGI_ACIKLAMA' },
      ],
    }),
    alt('7.2', { beyanKodu: 'POSTDOK_AY', beklenen: { min: 6 }, detaylar: [{ kod: 'POSTDOK_UNIVERSITE_TURU' }, { kod: 'POSTDOK_UNIVERSITE' }] }),
    alt('7.3', {
      ...onay('ARGE_PROJESI'),
      detaylar: [
        { kod: 'ARGE_KAYNAK', izinli: ['TUBITAK', 'TUSEB', 'AB', 'TUB', 'BAP_ONCELIKLI'] },
        { kod: 'ARGE_PROJE_ADI' },
        { kod: 'ARGE_ROL', izinli: ['yurutucu', 'arastirmaci'] },
        { kod: 'ARGE_EKIP' },
        { kod: 'ARGE_BASLANGIC', tarih: true },
        { kod: 'ARGE_DURUM' },
        { kod: 'ARGE_BITIS', tarih: true, sonra: 'ARGE_BASLANGIC', kosul: { beyanKodu: 'ARGE_DURUM', esit: 'tamamlandi' } },
      ],
    }),
  ],
});
/** Madde 8: son atama tarihinden sonra, her atama yılı için 25 puan. */
const MADDE_8 = kosul('8', 'MIN_PUAN', false, {
  kodlar: [...A4, 'A-3a', 'A-3b', 'A-4a', 'B-1', 'B-2', 'C-1', 'C-2', 'D-1', 'E-1', 'F-1', 'H-1', 'G-1', 'G-2'],
  esik: 25, esikCarpaniBeyan: 'ATAMA_YIL', tarihSiniri: 'sonAtama', detaylar: [{ kod: 'ATAMA_YIL_ACIKLAMA' }],
}, { referansToplam: true });
/**
 * Metin o havuz için "…puanlanmamış" demediği hâlde önceki bir koşul tüketiyorsa tüketen koşul
 * kullanılmış eserleri de görür: 9b, 10b ve ikameli şıkların ana havuzları (ikame havuzu görmez).
 */
const GORUR = { kullanilanlarDahil: true };
/** Madde 2.7: doçentlikten sonra en az 5 yıl. */
const BES_YIL = {
  beyanKodu: 'DOCENTLIK_SONRASI_CALISMA_YIL', beklenen: { min: 5 }, detaylar: [{ kod: 'DOCENTLIK_SONRASI_CALISMA_YIL_ACIKLAMA' }],
};
const TEZ_YONETIMI = onay('LISANSUSTU_TEZ_YONETIMI');
const TIK = onay('TIK_UYELIGI_PROGRAMSIZ');
const SAVUNMA = onay('TEZ_SAVUNMASI_PROGRAMSIZ');

/** "C-2 (BKCI, Scopus)": C-2 yalnız dizin beyanı (seçeneği) BKCI / Scopus olan kayıtlarda sayılır. */
const C2_BKCI = { 'C-2': { secenek: ['bkciScopus'] } };

/**
 * Kadro / temel alan için üst koşullar `sira` düzeninde (PDF sayfa 5–9). "C-2 (BKCI, Scopus)" yazan
 * şıklarda (11b, 11c, 12b, 12c, 13b, 14b, 14c) C-2 `ozellikSuzgeci` ile yalnız BKCI / Scopus beyanıyla sayılır.
 */
const BEKLENEN_KOSULLAR = {
  'DR_OGR_UYESI/MUH': [
    MADDE_7,
    kosul('9a', 'BASLICA_ESER', true, { adet: 1 }),
    kosul('9b', 'MIN_PUAN', true, { kodlar: [...A4, 'A-3a'], esik: 60, ...GORUR }),
    kosul('9c', 'MIN_ADET', false, { kodlar: ['D-1', 'D-3'], adet: 2, altSart: { kodlar: ['D-1'], adet: 1 } }),
    kosul('9c', 'MIN_ADET', false, { kodlar: ['B-1', 'E-1'], adet: 2 }),
    kosul('9d', 'MIN_ADET', false, { kategoriler: ['A', 'K'], kodlar: ['B-1', 'B-3', 'D-1'], adet: 2, tezden: true, altSart: { adet: 1, tezTuru: 'doktora' } }),
    kosul('9e', 'IKAMELI_PUAN', true, { kategoriler: KLM, esik: 15, ikame: { kodlar: [...A4, 'A-3a'] }, ...GORUR }),
    kosul('9f', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 150 }),
    kosul('9g', 'MIN_PUAN', false, { esik: 250 }, { referansToplam: true }),
    kosul('9h', 'BEYAN', false, DIL),
  ],
  'DR_OGR_UYESI/MIM_SOS_SAG': [
    MADDE_7,
    kosul('10a', 'BASLICA_ESER', true, { adet: 1 }),
    kosul('10b', 'MIN_PUAN', true, { kodlar: [...A4, 'A-3a', 'A-3b', 'C-1', 'C-2', 'D-1'], esik: 60, ...GORUR }),
    kosul('10c', 'MIN_ADET', false, { kodlar: ['B-1', 'B-3', 'D-1', 'E-1'], adet: 4 }),
    kosul('10d', 'MIN_ADET', false, { kategoriler: ['A', 'K'], kodlar: ['B-1', 'B-3', 'C-1', 'C-2', 'D-1'], adet: 2, tezden: true, altSart: { adet: 1, tezTuru: 'doktora' } }),
    kosul('10e', 'IKAMELI_PUAN', true, {
      kategoriler: KLM, esik: 15, ikame: { kodlar: [...A4, 'A-3a', 'A-3b', 'A-4a', 'B-1', 'B-3', 'C-1', 'C-2'] }, ...GORUR,
    }),
    kosul('10f', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 150 }),
    kosul('10g', 'MIN_PUAN', false, { esik: 250 }, { referansToplam: true }),
    kosul('10h', 'BEYAN', false, DIL),
  ],
  'DR_OGR_YENIDEN/MUH': [MADDE_8],
  'DR_OGR_YENIDEN/MIM_SOS_SAG': [MADDE_8],
  'DOCENT/MUH': [
    MADDE_7,
    kosul('11a', 'BASLICA_ESER', true, { adet: 2, tarihSiniri: 'doktora', kendiTezindenHaric: true }),
    kosul('11b', 'MIN_ADET', true, {
      kodlar: [...A4, 'C-1', 'C-2'], adet: 1, tarihSiniri: 'doktora', kendiTezindenHaric: true, ozellikSuzgeci: C2_BKCI,
    }),
    kosul('11c', 'MIN_PUAN', true, {
      kodlar: [...A4, 'A-3a', 'C-1', 'C-2'], esik: 100, tarihSiniri: 'doktora', ozellikSuzgeci: C2_BKCI,
    }),
    kosul('11d', 'IKAMELI_PUAN', true, {
      kategoriler: B_F, esik: 70, altEsik: { esik: 35, tarihSiniri: 'doktora' }, ikame: { kategoriler: ['A'] }, ...GORUR,
    }),
    kosul('11e', 'IKAMELI_PUAN', true, {
      kategoriler: KLM, esik: 30, tarihSiniri: 'doktora', ikame: { kodlar: A4 }, ...GORUR,
    }),
    kosul('11f', 'BEYAN', false, onay('DERS_VEYA_TEZ')),
    kosul('11g', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 400 }),
    kosul('11h', 'MIN_PUAN', false, { esik: 650 }, { referansToplam: true }),
    kosul('11i', 'BEYAN', false, DIL),
  ],
  'DOCENT/MIM_SOS_SAG': [
    MADDE_7,
    kosul('12a', 'BASLICA_ESER', true, { adet: 2, tarihSiniri: 'doktora', kendiTezindenHaric: true }),
    kosul('12b', 'MIN_ADET', true, {
      kodlar: [...A4, 'A-3a', 'A-3b', 'C-1', 'C-2'], adet: 1, tarihSiniri: 'doktora', kendiTezindenHaric: true, ozellikSuzgeci: C2_BKCI,
    }),
    kosul('12c', 'MIN_PUAN', true, {
      kodlar: [...A4, 'A-3a', 'A-3b', 'C-1', 'C-2', 'D-1'], esik: 100, tarihSiniri: 'doktora', ozellikSuzgeci: C2_BKCI,
    }),
    kosul('12d', 'IKAMELI_PUAN', true, {
      kategoriler: B_F, esik: 70, altEsik: { esik: 35, tarihSiniri: 'doktora', onceAna: true }, ikame: { kategoriler: ['A'] }, ...GORUR,
    }),
    kosul('12e', 'IKAMELI_PUAN', true, {
      kategoriler: KLM, esik: 30, tarihSiniri: 'doktora', ikame: { kodlar: [...A4, 'A-3a', 'A-3b'] }, ...GORUR,
    }),
    kosul('12f', 'BEYAN', false, onay('DERS_VEYA_TEZ')),
    kosul('12g', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 400 }),
    kosul('12h', 'MIN_PUAN', false, { esik: 650 }, { referansToplam: true }),
    kosul('12i', 'BEYAN', false, DIL),
  ],
  'PROFESOR/MUH': [
    MADDE_7,
    kosul('13a', 'BASLICA_ESER', true, { adet: 3, enAzBiriSonra: 'docentlik' }),
    kosul('13b', 'MIN_ADET', true, { kodlar: [...A4, 'C-1', 'C-2'], adet: 2, tarihSiniri: 'docentlik', ozellikSuzgeci: C2_BKCI }),
    kosul('13c', 'IKAMELI_PUAN', true, {
      kategoriler: KLM, esik: 50, tarihSiniri: 'docentlik', ikame: { kodlar: A4, tarihSiniri: 'doktora' }, ...GORUR,
    }),
    kosul('13d', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 250, tarihSiniri: 'docentlik' }),
    kosul('13d', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 650 }),
    kosul('13e', 'MIN_PUAN', false, { esik: 850 }, { referansToplam: true }),
    kosul('13f', 'BIRINDEN_BIRI', false, {}, { altlar: [alt('13f.1', TEZ_YONETIMI), alt('13f.2', TIK), alt('13f.3', SAVUNMA)] }),
    kosul('13g', 'BEYAN', false, DIL),
    kosul('13h', 'BEYAN', false, BES_YIL),
  ],
  'PROFESOR/MIM_SOS_SAG': [
    MADDE_7,
    kosul('14a', 'BASLICA_ESER', true, { adet: 3, enAzBiriSonra: 'docentlik' }),
    kosul('14b', 'MIN_ADET', true, {
      kodlar: [...A4, 'A-3a', 'A-3b', 'C-1', 'C-2'], adet: 2, tarihSiniri: 'docentlik', ozellikSuzgeci: C2_BKCI,
    }),
    kosul('14c', 'IKAMELI_PUAN', true, {
      kategoriler: KLM, esik: 50, tarihSiniri: 'docentlik',
      ikame: { kodlar: [...A4, 'A-3a', 'A-3b', 'C-1', 'C-2'], ozellikSuzgeci: C2_BKCI, tarihSiniri: 'doktora' }, ...GORUR,
    }),
    kosul('14d', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 250, tarihSiniri: 'docentlik' }),
    kosul('14d', 'MIN_PUAN', false, { kategoriler: A_G_KLM, esik: 650 }),
    kosul('14e', 'MIN_PUAN', false, { esik: 850 }, { referansToplam: true }),
    kosul('14e', 'BIRINDEN_BIRI', false, {}, {
      altlar: [alt('14e.1', onay('LISANSUSTU_PROGRAMI_VAR')), alt('14e.2', TIK), alt('14e.3', SAVUNMA)],
    }),
    kosul('14f', 'BEYAN', false, TEZ_YONETIMI),
    kosul('14g', 'BEYAN', false, DIL),
    kosul('14h', 'BEYAN', false, BES_YIL),
  ],
};

/**
 * Ham kayıtlardan kadro / alan için üst koşulları ve alt koşullarını `sira`'ya göre seçer
 * (`KuralSeti.kosullar` ile aynı eşleme).
 * @param {string} kadro @param {string} alan
 */
function hamKosullar(kadro, alan) {
  const siraya = (/** @type {any} */ a, /** @type {any} */ b) => a.sira - b.sira;
  return kosullar
    .filter((k) => k.kadro === kadro && (k.temelAlan === null || k.temelAlan === alan) && k.ustKosulId === null)
    .sort(siraya)
    .map((k) => ({ ...k, altlar: kosullar.filter((a) => a.ustKosulId === k.id).sort(siraya) }));
}

const KADRO_ALANLARI = KADROLAR.flatMap((kadro) => TEMEL_ALANLAR.map((alan) => [kadro, alan]));

describe('kosullar.json', () => {
  test('her kadro ve alan için Madde 7–14 koşulları sırasıyla (PDF sayfa 5–9)', () => {
    for (const [kadro, alan] of KADRO_ALANLARI) {
      const gercek = hamKosullar(kadro, alan).map((k) => ({
        maddeNo: k.maddeNo, tip: k.tip, tuketir: k.tuketir, parametreler: k.parametreler, referansToplam: k.referansToplam,
        altlar: k.altlar.map((/** @type {any} */ a) => ({ maddeNo: a.maddeNo, tip: a.tip, parametreler: a.parametreler })),
      }));
      expect(gercek, `${kadro}/${alan}`).toEqual(BEKLENEN_KOSULLAR[/** @type {keyof typeof BEKLENEN_KOSULLAR} */ (`${kadro}/${alan}`)]);
    }
  });

  test('her kayıt geçerli alanlar taşır, tablo1 kodlarına başvurur ve bir kadro / alana bağlanır', () => {
    const kodlar = new Set(tablo1.map((t) => t.kod));
    const kategoriKodlari = new Set(kuralSetiSeed.kategoriler.map((/** @type {any} */ k) => k.kod));
    expect(kosullar.length).toBeGreaterThan(0);
    const idler = kosullar.map((k) => k.id);
    expect(new Set(idler).size).toBe(idler.length);
    const anahtarlar = ['aciklama', 'id', 'kadro', 'maddeNo', 'mesajSablonu', 'parametreler', 'referansToplam',
      'sira', 'temelAlan', 'tip', 'tuketir', 'ustKosulId'];
    for (const k of kosullar) {
      const ad = `${k.id} ${k.maddeNo}`;
      expect(Object.keys(k).sort(), ad).toEqual(anahtarlar);
      expect(Number.isInteger(k.id) && k.id > 0, ad).toBe(true);
      expect(KADROLAR, ad).toContain(k.kadro);
      expect(k.temelAlan === null || TEMEL_ALANLAR.includes(k.temelAlan), ad).toBe(true);
      expect(Object.hasOwn(KOSUL_TIPLERI, k.tip), ad).toBe(true);
      expect(k.maddeNo.length, ad).toBeLessThanOrEqual(10);
      expect(Number.isInteger(k.sira) && k.sira >= 0, ad).toBe(true);
      expect(k.aciklama.length, ad).toBeGreaterThan(0);
      expect(k.aciklama.length, ad).toBeLessThanOrEqual(255);
      expect(k.mesajSablonu, ad).toBe(beklenenSablon(k));
      expect(typeof k.tuketir, ad).toBe('boolean');
      expect(typeof k.referansToplam, ad).toBe('boolean');
      const p = k.parametreler;
      for (const kod of [...(p.kodlar ?? []), ...(p.ikame?.kodlar ?? []), ...(p.altSart?.kodlar ?? [])]) {
        expect(kodlar.has(kod), `${ad} ${kod}`).toBe(true);
      }
      for (const kat of [...(p.kategoriler ?? []), ...(p.ikame?.kategoriler ?? [])]) {
        expect(kategoriKodlari.has(kat), `${ad} ${kat}`).toBe(true);
      }
      if (k.tip === 'BEYAN') {
        expect(p.beyanKodu, ad).toMatch(/^[A-Z][A-Z0-9_]*$/);
        if (p.beklenen.alternatif) expect(p.beklenen.alternatif.beyanKodu, ad).toMatch(/^[A-Z][A-Z0-9_]*$/);
        expect(k.tuketir, ad).toBe(false);
      }
      if (k.tip === 'BIRINDEN_BIRI') expect(k.tuketir, ad).toBe(false);
      if (k.ustKosulId !== null) {
        const ust = kosullar.find((u) => u.id === k.ustKosulId);
        expect(ust?.tip, ad).toBe('BIRINDEN_BIRI');
        expect([ust?.kadro, ust?.temelAlan], ad).toEqual([k.kadro, k.temelAlan]);
        expect([k.tuketir, k.referansToplam], ad).toEqual([false, false]);
      }
    }
    // Hiçbir kayıt boşta kalmaz: her biri bir kadro / alanın üst ya da alt koşuludur.
    const kullanilan = new Set(KADRO_ALANLARI.flatMap(([kadro, alan]) =>
      hamKosullar(kadro, alan).flatMap((k) => [k.id, ...k.altlar.map((/** @type {any} */ a) => a.id)])));
    expect(kullanilan.size).toBe(kosullar.length);
  });

  test('her kadro ve alanda tek referans toplam: G tavanının dayandığı toplam (Tablo 1, G başlığı)', async () => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    const beklenen = {
      'DR_OGR_UYESI/MUH': 250, 'DR_OGR_UYESI/MIM_SOS_SAG': 250, 'DR_OGR_YENIDEN/MUH': 25, 'DR_OGR_YENIDEN/MIM_SOS_SAG': 25,
      'DOCENT/MUH': 650, 'DOCENT/MIM_SOS_SAG': 650, 'PROFESOR/MUH': 850, 'PROFESOR/MIM_SOS_SAG': 850,
    };
    for (const [kadro, alan] of KADRO_ALANLARI) {
      const referanslar = hamKosullar(kadro, alan).filter((k) => k.referansToplam);
      expect(referanslar, `${kadro}/${alan}`).toHaveLength(1);
      expect(ks.toplamEsik(kadro, alan)).toBe(beklenen[/** @type {keyof typeof beklenen} */ (`${kadro}/${alan}`)]);
    }
  });

  test('mesaj şablonları sayıdan sonra ek gerektirmez', () => {
    for (const k of kosullar) expect(k.mesajSablonu, k.maddeNo).not.toMatch(/\{(gerekli|mevcut)\}['’]/);
  });

  test('Madde 8: ATAMA_YIL 3 beyanıyla eşik 75', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const rapor = motor.calistir([], {
      kadro: 'DR_OGR_YENIDEN', temelAlan: 'MUH', basvuruTarihi: '2027-05-01', beyanlar: { ATAMA_YIL: 3 },
    });
    expect(rapor.kosulSonuclari.map((s) => s.maddeNo)).toEqual(['8']);
    const [sonuc] = rapor.kosulSonuclari;
    expect([sonuc.gerekli, sonuc.mevcut, sonuc.saglandi]).toEqual([75, 0, false]);
    expect(sonuc.mesaj()).toBe('Bu koşul için gerekli puan 75, mevcut puanınız 0.');
  });

  test.each([
    ['DR_OGR_UYESI', 'MUH'], ['DR_OGR_UYESI', 'MIM_SOS_SAG'], ['DR_OGR_YENIDEN', 'MUH'], ['DR_OGR_YENIDEN', 'MIM_SOS_SAG'],
    ['DOCENT', 'MUH'], ['DOCENT', 'MIM_SOS_SAG'], ['PROFESOR', 'MUH'], ['PROFESOR', 'MIM_SOS_SAG'],
  ])('%s / %s koşulları hatasız kurulur ve boş faaliyet listesiyle değerlendirilir', async (kadro, alan) => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    const hamlar = hamKosullar(kadro, alan);
    expect(hamlar.length).toBeGreaterThan(0);
    expect(ks.kosullar(kadro, alan).map((k) => k.constructor.name)).toEqual(
      hamlar.map((k) => (k.parametreler.dilSinavi ? 'DilSinaviKosulu' : KOSUL_TIPLERI[/** @type {keyof typeof KOSUL_TIPLERI} */ (k.tip)])),
    );
    const rapor = new HesaplamaMotoru(ks).calistir([], {
      kadro, temelAlan: alan, doktoraTarihi: '2018-06-01', docentlikTarihi: '2022-06-01', basvuruTarihi: '2027-05-01',
    });
    expect(rapor.uyarilar).toEqual([]);
    expect(rapor.kosulSonuclari.map((s) => s.maddeNo)).toEqual(hamlar.map((k) => k.maddeNo));
    expect(rapor.kosulSonuclari.every((s) => !s.saglandi)).toBe(true);
    for (const s of rapor.kosulSonuclari) expect(s.mesaj().length, s.maddeNo).toBeGreaterThan(0);
  });

  test('Madde 11 sırası ve tipleri tasarım 3.7 ile aynı', async () => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    const nesneler = /** @type {any[]} */ (ks.kosullar('DOCENT', 'MUH'));
    expect(nesneler.map((k) => [k.maddeNo, k.constructor.name, k.tuketir])).toEqual([
      ['7', 'BirindenBiriKosulu', false],
      ['11a', 'BaslicaEserKosulu', true],
      ['11b', 'MinAdetKosulu', true],
      ['11c', 'MinPuanKosulu', true],
      ['11d', 'IkameliPuanKosulu', true],
      ['11e', 'IkameliPuanKosulu', true],
      ['11f', 'BeyanKosulu', false],
      ['11g', 'MinPuanKosulu', false],
      ['11h', 'MinPuanKosulu', false],
      ['11i', 'DilSinaviKosulu', false],
    ]);
    expect(hamKosullar('DOCENT', 'MUH').map((k) => k.sira)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(nesneler[0].altKosullar.map((/** @type {any} */ a) => [a.maddeNo, a.beyanKodu, a.tuketir])).toEqual([
      ['7.1', 'SANAYI_ISBIRLIGI', false], ['7.2', 'POSTDOK_AY', false], ['7.3', 'ARGE_PROJESI', false],
    ]);
  });

  test('Madde 11 eşikleri', async () => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    const k = Object.fromEntries(ks.kosullar('DOCENT', 'MUH').map((n) => [n.maddeNo, /** @type {any} */ (n)]));
    expect(k['11a'].adet).toBe(2);
    expect(k['11b'].adet).toBe(1);
    expect(k['11c'].esik).toBe(100);
    expect([k['11d'].esik, k['11d'].altEsik]).toEqual([70, { esik: 35, tarihSiniri: 'doktora' }]);
    expect(k['11e'].esik).toBe(30);
    expect(k['11g'].esik).toBe(400);
    expect(k['11h'].esik).toBe(650);
    expect(hamKosullar('DOCENT', 'MUH').find((r) => r.maddeNo === '11h')?.referansToplam).toBe(true);
    expect(ks.toplamEsik('DOCENT', 'MUH')).toBe(650);
    expect(k['11i'].beklenen).toEqual(DIL.beklenen);
  });

  test('elle hesaplanmış senaryo: Mühendislik doçentlik başvurusu tüm koşulları sağlar', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const faaliyetler = [
      { id: 'm1', kod: 'A-1a', secenek: 'Q1', tarih: '2020-01-10', baslicaEser: true }, // 60, tek yazar → 11a
      { id: 'm2', kod: 'A-1a', secenek: 'Q1', tarih: '2021-01-10', baslicaEser: true }, // 60 → 11a
      { id: 'm3', kod: 'A-1a', secenek: 'yuzde10', tarih: '2022-01-10' }, // 90 → 11b (en yüksek puanlı)
      { id: 'm4', kod: 'A-1b', tarih: '2022-02-10' }, // 40 → 11c
      { id: 'm5', kod: 'A-2a', tarih: '2022-03-10' }, // 30 → 11c
      { id: 'm6', kod: 'A-3a', tarih: '2023-01-10' }, // 25 → 11c
      { id: 'm7', kod: 'A-3a', tarih: '2023-02-10' }, // 25 → 11c: 40 + 30 + 25 + 25 = 120
      { id: 'd1', kod: 'D-1', tarih: '2019-01-10' }, // 20 → 11d
      { id: 'd2', kod: 'D-1', tarih: '2019-02-10' }, // 20 → 11d
      { id: 'd3', kod: 'D-1', tarih: '2019-03-10' }, // 20 → 11d
      { id: 'd4', kod: 'D-3', tarih: '2019-04-10' }, // 10 → 11d: 70, hepsi doktora sonrası
      { id: 'k1', kod: 'K-3', tarih: '2023-01-01', ozellikler: { rol: 'yurutucu' } }, // 90 → 11e
      { id: 'r1', kod: 'R-1' }, // 200, yalnız toplamda (11h)
    ];
    const aday = {
      kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01', basvuruTarihi: '2027-05-01',
      beyanlar: { POSTDOK_AY: 6, POSTDOK_UNIVERSITE_TURU: 'teknik', POSTDOK_UNIVERSITE: 'Örnek Teknik Üniversitesi', DERS_VEYA_TEZ: true, DERS_VEYA_TEZ_ACIKLAMA: 'Dersler', DIL_SINAVI: 'YDS', DIL_SINAV_TARIHI: '2025-04-06', DIL_PUANI: 70 },
    };
    const rapor = motor.calistir(faaliyetler, aday);
    expect(rapor.uyarilar).toEqual([]);
    const sonuc = Object.fromEntries(rapor.kosulSonuclari.map((s) => [s.maddeNo, s]));
    expect(sonuc['11a'].kullanilanlar).toEqual(['m1', 'm2']);
    expect(sonuc['11b'].kullanilanlar).toEqual(['m3']);
    expect([sonuc['11c'].mevcut, sonuc['11c'].kullanilanlar]).toEqual([120, ['m4', 'm5', 'm6', 'm7']]);
    expect([sonuc['11d'].mevcut, sonuc['11d'].detay.altEsikMevcut]).toEqual([70, 70]);
    expect([sonuc['11e'].mevcut, sonuc['11e'].kullanilanlar]).toEqual([90, ['k1']]);
    // (A–G) + (K+L+M): 60 + 60 + 90 + 40 + 30 + 25 + 25 + 70 + 90 = 490; toplam 490 + 200 = 690.
    expect(sonuc['11g'].mevcut).toBe(490);
    expect(sonuc['11h'].mevcut).toBe(690);
    expect(sonuc['7'].altSonuclar.map((a) => [a.maddeNo, a.saglandi])).toEqual([['7.1', false], ['7.2', true], ['7.3', false]]);
    expect(rapor.kosulSonuclari.filter((s) => !s.saglandi).map((s) => s.maddeNo)).toEqual([]);
    expect(rapor.tumuSaglandi).toBe(true);

    // Tamamen yabancı dille eğitim yapılan bölümde dil eşiği 85'tir (Madde 2.6).
    const yabanci = motor.calistir(faaliyetler, { ...aday, beyanlar: { ...aday.beyanlar, YABANCI_DIL_BOLUM: true } });
    const dil = yabanci.kosulSonuclari.find((s) => s.maddeNo === '11i');
    expect([dil?.saglandi, dil?.mesaj()]).toEqual([false, 'Bu koşul için gerekli puan 85, mevcut puanınız 70.']);
  });

  test('Madde 13f ve 14e: tez yönetimi ya da lisansüstü programı olmayan bölümde TİK / savunma', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    /** Beyanlar zorunlu açıklamalarıyla verilir. @param {string} alan @param {string} madde @param {Object<string, any>} beyanlar */
    const saglandi = (alan, madde, beyanlar) => motor
      .calistir([], {
        kadro: 'PROFESOR', temelAlan: alan, basvuruTarihi: '2027-05-01',
        beyanlar: { ...beyanlar, ...Object.fromEntries(Object.keys(beyanlar).map((k) => [`${k}_ACIKLAMA`, 'Açıklama'])) },
      })
      .kosulSonuclari.filter((s) => s.maddeNo === madde).map((s) => s.saglandi);
    expect(saglandi('MUH', '13f', {})).toEqual([false]);
    expect(saglandi('MUH', '13f', { LISANSUSTU_TEZ_YONETIMI: true })).toEqual([true]);
    expect(saglandi('MUH', '13f', { TEZ_SAVUNMASI_PROGRAMSIZ: true })).toEqual([true]);
    // 14e: 850 puan ve (lisansüstü program var ya da TİK / savunma); 14f'de tez yönetimi ayrıca aranır.
    expect(saglandi('MIM_SOS_SAG', '14e', { LISANSUSTU_PROGRAMI_VAR: true })).toEqual([false, true]);
    expect(saglandi('MIM_SOS_SAG', '14e', { TIK_UYELIGI_PROGRAMSIZ: true })).toEqual([false, true]);
    expect(saglandi('MIM_SOS_SAG', '14f', { TIK_UYELIGI_PROGRAMSIZ: true })).toEqual([false]);
    expect(saglandi('MIM_SOS_SAG', '14f', { LISANSUSTU_TEZ_YONETIMI: true })).toEqual([true]);
  });

  test('Madde 8 yalnız son atama tarihinden sonraki faaliyetleri sayar', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const faaliyetler = [
      { id: 'once', kod: 'A-1b', tarih: '2023-01-10' }, // 40, son atamadan önce
      { id: 'sonra', kod: 'A-2a', tarih: '2024-03-10' }, // 30
      { id: 'tarihsiz', kod: 'D-1' }, // 20, tarih yok
    ];
    const aday = { kadro: 'DR_OGR_YENIDEN', temelAlan: 'MUH', basvuruTarihi: '2027-05-01', beyanlar: { ATAMA_YIL: 1, ATAMA_YIL_ACIKLAMA: 'Bir yıl' } };
    const [sonuc] = motor.calistir(faaliyetler, { ...aday, sonAtamaTarihi: '2023-09-01' }).kosulSonuclari;
    expect([sonuc.gerekli, sonuc.mevcut, sonuc.kullanilanlar, sonuc.saglandi]).toEqual([25, 30, ['sonra'], true]);
    // Son atama tarihi girilmezse hiçbir faaliyet sayılmaz.
    expect(motor.calistir(faaliyetler, aday).kosulSonuclari[0].mevcut).toBe(0);
  });

  test('9b, 9a’da başlıca eser sayılan makaleyi de sayar; 9e ikamesi onu kullanmaz', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const rapor = motor.calistir(
      [{ id: 'm1', kod: 'A-1a', secenek: 'Q1', tarih: '2020-01-10', baslicaEser: true }], // 60, tek yazar
      { kadro: 'DR_OGR_UYESI', temelAlan: 'MUH', basvuruTarihi: '2027-05-01' },
    );
    const sonuc = Object.fromEntries(rapor.kosulSonuclari.map((s) => [s.maddeNo, s]));
    expect([sonuc['9a'].saglandi, sonuc['9a'].kullanilanlar]).toEqual([true, ['m1']]);
    expect([sonuc['9b'].mevcut, sonuc['9b'].saglandi, sonuc['9b'].kullanilanlar]).toEqual([60, true, ['m1']]);
    expect([sonuc['9e'].mevcut, sonuc['9e'].kullanilanlar]).toEqual([0, []]);
  });

  test('9b kullanılmış başlıca eseri sayar, taze eser 9e için kalır', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const rapor = motor.calistir(
      [
        { id: 'bas', kod: 'A-1a', secenek: 'Q1', tarih: '2022-01-01', baslicaEser: true }, // 60, 9a'da kullanılır
        { id: 'taze', kod: 'A-1a', secenek: 'yuzde10', tarih: '2022-01-01' }, // 90
      ],
      { kadro: 'DR_OGR_UYESI', temelAlan: 'MUH', doktoraTarihi: '2018-01-01' },
    );
    const sonuc = Object.fromEntries(rapor.kosulSonuclari.map((s) => [s.maddeNo, s]));
    expect([sonuc['9a'].saglandi, sonuc['9a'].kullanilanlar]).toEqual([true, ['bas']]);
    expect([sonuc['9b'].saglandi, sonuc['9b'].kullanilanlar]).toEqual([true, ['bas']]);
    expect([sonuc['9e'].saglandi, sonuc['9e'].kullanilanlar]).toEqual([true, ['taze']]);
  });

  test('11d ana havuzu 11a’da sayılan kitabı da sayar; dört yazarlı kitap başlıca eser olmaz', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari())));
    const aday = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01', basvuruTarihi: '2027-05-01' };
    const kitap = { kod: 'C-1', secenek: 'bkciScopus', baslicaEser: true };
    const rapor = motor.calistir([
      { ...kitap, id: 'c1', tarih: '2020-01-10' }, // 60, tek yazar
      { ...kitap, id: 'c2', tarih: '2021-01-10', yazarSayisi: 3 }, // 60 ÷ 3 = 20, üç yazar
    ], aday);
    const sonuc = Object.fromEntries(rapor.kosulSonuclari.map((s) => [s.maddeNo, s]));
    expect([sonuc['11a'].saglandi, sonuc['11a'].kullanilanlar]).toEqual([true, ['c1', 'c2']]);
    expect([sonuc['11d'].mevcut, sonuc['11d'].saglandi, sonuc['11d'].kullanilanlar]).toEqual([80, true, ['c1', 'c2']]);

    const dortYazarli = motor.calistir([
      { ...kitap, id: 'c1', tarih: '2020-01-10' },
      { ...kitap, id: 'c2', tarih: '2021-01-10', yazarSayisi: 4 },
    ], aday).kosulSonuclari.find((s) => s.maddeNo === '11a');
    expect(dortYazarli?.saglandi).toBe(false);
    expect(dortYazarli?.detay.uymayanlar).toEqual([{ id: 'c2', nedenler: ['üçten fazla yazarlı'] }]);
  });
});

const BASLICA_SARTLARI = ['tekYazar', 'danismaniIle', 'kProjesinden'];
/** Mimarlık / Sosyal / Sağlık 1.1–1.4: 1.3 "Makalenin yazarlarından ilk sırada yer alan yazar". */
const MIM_MAKALE_SARTLARI = ['tekYazar', 'danismaniIle', 'ilkYazar', 'kProjesinden'];
/** BaslicaEserTanimi'nin tanıdığı şart adları. */
const GECERLI_SARTLAR = [...BASLICA_SARTLARI, 'enFazla3Yazar', 'ilkYazar', 'tekIsimli'];
/** Tablo 2, C: başlıca eser olan kitap en fazla üç yazarlı, kitapta bölüm tek yazarlı olmalıdır. */
const KITAP = { herhangiBiri: ['enFazla3Yazar'] };
const BOLUM = { herhangiBiri: ['tekYazar'] };
/** Doçent / profesörde "C-2 (BKCI, Scopus)": tek yazarlı ve dizin beyanı BKCI / Scopus. */
const BOLUM_BKCI = { herhangiBiri: ['tekYazar'], ozellikSuzgeci: { 'C-2': { secenek: ['bkciScopus'] } } };
/** "Alanında Uluslararası / Ulusal tescillenmiş" patent: L-1 / L-2 patent seçeneği, tescil ya da ticarileşme. */
const PATENT = { secenek: ['patent'], durum: ['tescil', 'ticari'] };
const PATENT_SUZGECI = { 'L-1': PATENT, 'L-2': PATENT };
const L = ['L-1', 'L-2'];
const TEK_ISIMLI = { herhangiBiri: ['tekIsimli'], ozellikSuzgeci: PATENT_SUZGECI };
const COK_ISIMLI = { ozellikSuzgeci: PATENT_SUZGECI };

/**
 * Madde 6 (PDF sayfa 4–5): [temelAlan, kadroGrubu, secenekNo, faaliyetKodlari, gerekliAdet, sartlar].
 * 2. şık, Tablo 2 C'deki yazar şartları için C-1 (en fazla üç yazar) ve C-2 (tek yazar) diye ikiye ayrılır;
 * doçent / profesörde C-2 "(BKCI, Scopus)" dizin beyanıyla süzülür. Patent şıkkı (MUH 4 / 3, MİM 4) iki
 * satırdır: tescilli tek isimli patent (onay beyanı) ya da tescilli patentlerden en az iki tane. Seçeneğin
 * gerekliAdet'i koşulun adedinden az olamaz: MİM doçent / profesörlükte "3 adet A-3b / D-1" 3 makale ister.
 * MİM 1.3 "ilk sırada yer alan yazar" yazar sırası beyanıyla (1) sınanır.
 */
const BEKLENEN_BASLICA = [
  ['MUH', 'DR_OGR', 1, A4, null, { herhangiBiri: BASLICA_SARTLARI }],
  ['MUH', 'DR_OGR', 2, ['C-1'], null, KITAP],
  ['MUH', 'DR_OGR', 2, ['C-2'], null, BOLUM],
  ['MUH', 'DR_OGR', 3, ['A-3a'], 3, { herhangiBiri: ['tekYazar', 'danismaniIle'] }],
  ['MUH', 'DOC_PROF', 1, A4, null, { herhangiBiri: BASLICA_SARTLARI }],
  ['MUH', 'DOC_PROF', 2, ['C-1'], null, KITAP],
  ['MIM_SOS_SAG', 'DR_OGR', 1, [...A4, 'A-3a'], null, { herhangiBiri: MIM_MAKALE_SARTLARI }],
  ['MIM_SOS_SAG', 'DR_OGR', 2, ['C-1'], null, KITAP],
  ['MIM_SOS_SAG', 'DR_OGR', 2, ['C-2'], null, BOLUM],
  ['MIM_SOS_SAG', 'DR_OGR', 3, ['A-3b', 'D-1'], 3, { herhangiBiri: ['tekYazar', 'danismaniIle'] }],
  ['MIM_SOS_SAG', 'DR_OGR', 5, ['M-1', 'M-3'], null, {}],
  ['MIM_SOS_SAG', 'DOC_PROF', 1, [...A4, 'A-3a'], null, { herhangiBiri: MIM_MAKALE_SARTLARI }],
  ['MIM_SOS_SAG', 'DOC_PROF', 2, ['C-1'], null, KITAP],
  ['MIM_SOS_SAG', 'DOC_PROF', 5, ['M-1', 'M-3'], null, {}],
  ['MUH', 'DOC_PROF', 2, ['C-2'], null, BOLUM_BKCI],
  ['MIM_SOS_SAG', 'DOC_PROF', 2, ['C-2'], null, BOLUM_BKCI],
  ['MIM_SOS_SAG', 'DOC_PROF', 3, ['A-3b', 'D-1'], 3, { herhangiBiri: ['tekYazar', 'danismaniIle'] }],
  ['MUH', 'DR_OGR', 4, L, null, TEK_ISIMLI],
  ['MUH', 'DR_OGR', 4, L, 2, COK_ISIMLI],
  ['MUH', 'DOC_PROF', 3, L, null, TEK_ISIMLI],
  ['MUH', 'DOC_PROF', 3, L, 2, COK_ISIMLI],
  ['MIM_SOS_SAG', 'DR_OGR', 4, L, null, TEK_ISIMLI],
  ['MIM_SOS_SAG', 'DR_OGR', 4, L, 2, COK_ISIMLI],
  ['MIM_SOS_SAG', 'DOC_PROF', 4, L, null, TEK_ISIMLI],
  ['MIM_SOS_SAG', 'DOC_PROF', 4, L, 2, COK_ISIMLI],
];

describe('baslica-eser.json', () => {
  test('Madde 6 başlıca eser seçenekleri', () => {
    expect(baslicaEser.map((r) => [r.temelAlan, r.kadroGrubu, r.secenekNo, r.faaliyetKodlari, r.gerekliAdet, r.sartlar]))
      .toEqual(BEKLENEN_BASLICA);
  });

  test('her kural geçerli alanlar taşır ve tablo1 kodlarına başvurur', () => {
    const kodlar = new Set(tablo1.map((t) => t.kod));
    for (const r of baslicaEser) {
      const ad = `${r.temelAlan}/${r.kadroGrubu}/${r.secenekNo}`;
      expect(Object.keys(r).sort(), ad).toEqual(
        ['aciklama', 'faaliyetKodlari', 'gerekliAdet', 'kadroGrubu', 'sartlar', 'secenekNo', 'temelAlan'],
      );
      expect(TEMEL_ALANLAR, ad).toContain(r.temelAlan);
      expect(['DR_OGR', 'DOC_PROF'], ad).toContain(r.kadroGrubu);
      expect(r.aciklama.length, ad).toBeGreaterThan(0);
      expect(r.aciklama.length, ad).toBeLessThanOrEqual(255);
      expect(r.aciklama, ad).toMatch(new RegExp(`^${r.secenekNo}\\) `));
      for (const kod of r.faaliyetKodlari) expect(kodlar.has(kod), `${ad} ${kod}`).toBe(true);
      // Bir kod aynı grupta yalnız patent şıkkında (tek isimli / en az iki) iki seçenekte geçer; eser,
      // şartlarını sağladığı her seçenekte sayılır.
      const grup = baslicaEser.filter((d) => d.temelAlan === r.temelAlan && d.kadroGrubu === r.kadroGrubu && d !== r);
      for (const kod of r.faaliyetKodlari) {
        if (L.includes(kod)) continue;
        expect(grup.some((d) => d.faaliyetKodlari.includes(kod)), `${ad} ${kod}`).toBe(false);
      }
    }
  });

  test('tüm başlıca eser kuralları geçerli şart adları içerir', async () => {
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
    expect(baslicaEser.length).toBeGreaterThan(0);
    for (const r of baslicaEser) {
      for (const ad of r.sartlar.herhangiBiri ?? []) expect(GECERLI_SARTLAR, ad).toContain(ad);
    }
    // Her temel alan ve kadro grubu için BaslicaEserTanimi kurulur (bilinmeyen şart adı hata verir).
    for (const [kadro, alan, grup] of [
      ['DR_OGR_UYESI', 'MUH', 'DR_OGR'], ['DOCENT', 'MUH', 'DOC_PROF'], ['PROFESOR', 'MUH', 'DOC_PROF'],
      ['DR_OGR_UYESI', 'MIM_SOS_SAG', 'DR_OGR'], ['DOCENT', 'MIM_SOS_SAG', 'DOC_PROF'], ['PROFESOR', 'MIM_SOS_SAG', 'DOC_PROF'],
    ]) {
      const baslica = /** @type {any} */ (ks.kosullar(kadro, alan).find((k) => k.constructor.name === 'BaslicaEserKosulu'));
      expect(baslica?.tanim.kadroGrubu, `${kadro}/${alan}`).toBe(grup);
      expect(baslica.tanim.secenekler.map((/** @type {any} */ s) => s.kodlar), `${kadro}/${alan}`).toEqual(
        baslicaEser.filter((r) => r.temelAlan === alan && r.kadroGrubu === grup)
          .sort((a, b) => a.secenekNo - b.secenekNo).map((r) => r.faaliyetKodlari),
      );
    }
  });
});

describe('dil-sinavlari.json (ÖSYM Eşdeğerlikler Dokümanı, 11.03.2025)', () => {
  /** @type {any[]} */
  const sinavlar = seedOku('dil-sinavlari.json');
  /** @param {string} kod */
  const tablo = (kod) => sinavlar.find((s) => s.kod === kod).denklikler.map((/** @type {any} */ d) => [d.etiket, d.puan]);

  test('5 merkezi sınav ve 15 eşdeğer sınav vardır; hepsi 5 yıl geçerlidir', () => {
    expect(sinavlar.filter((s) => s.dil === null).map((s) => s.ad)).toEqual(['YDS', 'e-YDS', 'KPDS', 'ÜDS', 'YÖKDİL']);
    expect(sinavlar.filter((s) => s.dil !== null).map((s) => [s.kod, s.denklikler.length])).toEqual([
      ['CAMBRIDGE_C2', 3], ['CAMBRIDGE_C1', 3], ['LINGUASKILL', 14], ['TOEFL_IBT', 13], ['PTE_ACADEMIC', 13],
      ['OXFORD_ADVANCED', 13], ['OXFORD', 12], ['TESTDAF', 3], ['DSD_II', 2], ['TELC', 12], ['GOETHE', 12],
      ['DELF_DALF', 3], ['CELI', 3], ['DELE', 3], ['TORFL', 12],
    ]);
    expect(sinavlar.every((s) => s.gecerlilikYil === 5)).toBe(true);
  });

  test('her sınavda kodlar benzersiz, karşılıklar 40-100 arasında; puanlı sınavda alt sınırla birlikte azalır', () => {
    for (const s of sinavlar) {
      expect(new Set(s.denklikler.map((/** @type {any} */ d) => d.kod)).size, s.kod).toBe(s.denklikler.length);
      s.denklikler.forEach((/** @type {any} */ d, /** @type {number} */ i) => {
        expect(d.puan, `${s.kod} ${d.kod}`).toBeGreaterThanOrEqual(40);
        expect(d.puan, `${s.kod} ${d.kod}`).toBeLessThanOrEqual(100);
        if (s.giris === 'DUZEY') expect(d.altSinir).toBeNull();
        else if (i > 0) {
          expect(d.altSinir, `${s.kod} ${d.kod}`).toBeLessThan(s.denklikler[i - 1].altSinir);
          expect(d.puan, `${s.kod} ${d.kod}`).toBeLessThan(s.denklikler[i - 1].puan);
        }
      });
    }
  });

  test('belgedeki tablolardan seçme satırlar', () => {
    expect(tablo('TOEFL_IBT')).toEqual([
      ['120', 100], ['114', 95], ['108', 90], ['102', 85], ['96', 80], ['90', 75], ['84', 70], ['78', 65], ['72', 60], ['66', 55], ['60', 50], ['54', 45], ['48', 40],
    ]);
    expect(tablo('PTE_ACADEMIC').slice(5, 9)).toEqual([['75', 75], ['71', 70], ['67', 65], ['55', 60]]);
    expect(tablo('LINGUASKILL').slice(9)).toEqual([['167-173', 73], ['160-166', 70], ['153-159', 67], ['146-152', 63], ['140-145', 61]]);
    expect(tablo('TELC').slice(4, 8)).toEqual([['C1 · Sehr Gut', 80], ['C1 · Gut', 75], ['C1 · Befriedigend', 70], ['C1 · Ausreichend', 65]]);
    expect(tablo('TORFL').slice(0, 4)).toEqual([['Level 4 · 93-100', 100], ['Level 4 · 84-92', 95], ['Level 4 · 75-83', 90], ['Level 4 · 66-74', 85]]);
  });
});
