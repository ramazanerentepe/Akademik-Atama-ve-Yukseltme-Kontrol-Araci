// @ts-check
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '@akademik-puan/hesaplama';
import { kuralSetiJsonu } from '../src/servisler/kuralSetiDonusturucu.js';
import { seedDepo, seedOku } from './yardimcilar/seedDepo.js';

const YONTEMLER = ['YAZAR_CARPANLI', 'YAZAR_BOLUMLU', 'MIKTARLI', 'ROL', 'DURUM_CARPANLI', 'EKIP', 'SECENEKLI'];

/** @type {any[]} */
const tablo1 = seedOku('tablo1.json', []);
const kuralSetiSeed = seedOku('kural-seti.json', { kuralSeti: {}, kategoriler: [] });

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
  test('Tablo 1 A–F: her kod benzersiz, yöntem geçerli, her türün en az bir seçeneği var (ROL hariç)', () => {
    const kodlar = tablo1.map((t) => t.kod);
    expect(kodlar.length).toBeGreaterThan(0);
    expect(new Set(kodlar).size).toBe(kodlar.length);
    const kategoriKodlari = new Set(kuralSetiSeed.kategoriler.map((/** @type {any} */ k) => k.kod));
    const siralar = tablo1.map((t) => t.sira);
    expect(new Set(siralar).size).toBe(siralar.length);

    for (const t of tablo1) {
      expect(YONTEMLER, t.kod).toContain(t.puanlamaYontemi);
      expect(kategoriKodlari.has(t.kategoriKod), t.kod).toBe(true);
      expect(t.kod.startsWith(`${t.kategoriKod}-`), t.kod).toBe(true);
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
    const json = kuralSetiJsonu(await seedDepo().kuralSetiSatirlari());
    // Ek-1 (Tablo 3) seed'e ayrı görevde girer; burada yalnız Tablo 1 taban puanları sınanır.
    // Tek yazarlı satırın çarpanı yönetmelikte 1,00'dır.
    json.yazarCarpanlari = [{ id: 1, yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null }];
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json));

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
});
