// @ts-check
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '@akademik-puan/hesaplama';
import { kuralSetiJsonu } from '../src/servisler/kuralSetiDonusturucu.js';
import { seedDepo, seedOku } from './yardimcilar/seedDepo.js';

const YONTEMLER = ['YAZAR_CARPANLI', 'YAZAR_BOLUMLU', 'MIKTARLI', 'ROL', 'DURUM_CARPANLI', 'EKIP', 'SECENEKLI'];

/** @type {any[]} */
const tablo1 = seedOku('tablo1.json', []);
const kuralSetiSeed = seedOku('kural-seti.json', { kuralSeti: {}, kategoriler: [] });
/** @type {any[]} */
const ek1 = seedOku('ek1.json', []);
/** @type {any[]} */
const tavanlar = seedOku('tavanlar.json', []);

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
  return ['SECENEKLI', { ikinciDanismanCarpani: kod.startsWith('I-') ? 0.5 : 1 }];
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

    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepo().kuralSetiSatirlari()));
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
};

/** "O-1, 7" satırındaki hakemlik kodları (Tablo 2, PDF sayfa 16). */
const O_HAKEMLIK_KODLARI = ['O-1.1', 'O-1.2', 'O-1.3', 'O-1.4', 'O-1.5', 'O-7.1', 'O-7.2', 'O-7.3', 'O-7.4'];

/**
 * Tablo 1 başlıkları, Tablo 2 ve Madde 8'deki üst sınırlar, uygulama sırasıyla.
 * Adet ve grup sınırları önce, toplam puan sınırları sonra gelir; Madde 8 en sondadır.
 * Son alan açıklamada geçmesi gereken kaynak atfıdır.
 */
const BEKLENEN_TAVANLAR = [
  ['GRUP_ADET', { kategoriler: ['B'] }, { grupAlani: 'toplanti', maxAdet: 2 }, null, '(Tablo 2, B)'],
  ['GRUP_ADET', { kategoriler: ['E'] }, { grupAlani: 'toplanti', maxAdet: 2 }, null, '(Tablo 2, E)'],
  ['GRUP_ADET', { kodlar: ['O-5', 'O-11'] }, { grupAlani: 'toplanti', maxAdet: 1 }, null, '(Tablo 2, O-5, 11)'],
  ['DONEMSEL_ADET', { kodlar: ['N-3'] }, { maxAdet: 4, donem: 'yil' }, null, '(Tablo 2, N-3)'],
  ['TOPLAM_ADET', { kodlar: ['N-4'] }, { maxAdet: 10 }, null, '(Tablo 2, N-4)'],
  ['DONEMSEL_ADET', { kodlar: O_HAKEMLIK_KODLARI }, { maxAdet: 10, donem: 'yil' }, null, '(Tablo 2, O-1, 7)'],
  ['KATEGORI', { kodlar: ['H-1'] }, { ustSinir: 20, pencereYil: 2 }, null, '(Tablo 2, H-1)'],
  ['KATEGORI', { kategoriler: ['O'] }, { ustSinir: 100, pencereYil: null }, null, '(Tablo 1, O başlığı)'],
  ['ORANSAL', { kategoriler: ['G'] }, { oran: 0.2 }, null, '(Tablo 1 ve Tablo 2, G başlığı)'],
  ['KATEGORI', { kodlar: ['H-1'] }, { ustSinir: 5, pencereYil: null }, 'DR_OGR_YENIDEN', '(Madde 8)'],
  ['KATEGORI', { kodlar: ['G-1', 'G-2'] }, { ustSinir: 5, pencereYil: null }, 'DR_OGR_YENIDEN', '(Madde 8)'],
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
      expect(Object.keys(t.parametreler).sort(), t.aciklama).toEqual(parametreAdlari);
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
    const ks = KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepo().kuralSetiSatirlari()));
    expect(ks.tavanlar).toHaveLength(tavanlar.length);
    ks.tavanlar.forEach((/** @type {any} */ nesne, i) => {
      const kayit = tavanlar[i];
      const [sinifAdi] = TAVAN_TIPLERI[/** @type {keyof typeof TAVAN_TIPLERI} */ (kayit.tip)];
      expect(nesne.constructor.name, kayit.aciklama).toBe(sinifAdi);
      for (const [ad, deger] of Object.entries(kayit.parametreler)) expect(nesne[ad], `${kayit.aciklama} ${ad}`).toBe(deger);
      expect(nesne.kadro).toBe(kayit.kadro);
      expect(nesne.aciklama).toBe(kayit.aciklama);
      expect(nesne.kapsam.kodlar.size + nesne.kapsam.kategoriler.size, kayit.aciklama).toBeGreaterThan(0);
    });
  });
});

describe('seedDepo', () => {
  test('id atanmış bellekDepo satırları kurar', async () => {
    const satirlar = await seedDepo().kuralSetiSatirlari();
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
    const json = kuralSetiJsonu(await seedDepo().kuralSetiSatirlari());
    const ks = KuralSeti.jsondanOlustur(json);
    for (const t of tablo1) expect(ks.faaliyetTuru(t.kod), t.kod).not.toBeNull();
    expect(ks.faaliyetTuru('C-1')?.puan('bkciScopus')).toBe(60);
  });

  test('elle hesaplanmış senaryo: A, B, C, D, E, F kategorilerinden birer faaliyet', async () => {
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepo().kuralSetiSatirlari())));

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
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepo().kuralSetiSatirlari())));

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
   * Seed kural setiyle motor kurar. Koşullar ayrı görevde seed'e girer; G tavanının eşiği
   * Madde 11h'deki referans toplam (Doçentlik, Mühendislik: 650) olarak burada verilir.
   */
  async function seedMotoru() {
    const json = kuralSetiJsonu(await seedDepo().kuralSetiSatirlari());
    json.kosullar = [{
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11h', sira: 1, tip: 'MIN_PUAN',
      aciklama: 'Toplam puan', parametreler: { esik: 650 }, tuketir: false, referansToplam: true, mesajSablonu: null,
    }];
    return new HesaplamaMotoru(KuralSeti.jsondanOlustur(json));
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
    expect(rapor.liste.find((pf) => pf.id === 'g1')?.notlar).toEqual([`${tavanlar[8].aciklama}: 180 → 130`]);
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
    expect(yeniden.liste.find((pf) => pf.id === 'h1')?.notlar).toEqual([`${tavanlar[9].aciklama}: 8 → 5`]);
    // Doçentlikte Madde 8 sınırları yoktur; G toplamı 650 × %20 = 130'un altındadır.
    expect(puanlar(motor.calistir(faaliyetler, { ...aday, kadro: 'DOCENT' }))).toEqual({ h1: 8, g1: 6, g2: 4 });
  });
});
