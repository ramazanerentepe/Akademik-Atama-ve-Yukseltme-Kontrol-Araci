// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { Filtre } from '../../frontend/js/hesaplama/modeller/Filtre.js';
import { Havuz } from '../../frontend/js/hesaplama/modeller/Havuz.js';

let sayac = 0;
function pf(kod, ek = {}, puan = 10) {
  const faaliyet = Faaliyet.olustur({ id: `f${++sayac}`, kod, ...ek });
  return new PuanliFaaliyet(faaliyet, puan);
}
const aday = Aday.olustur({
  kadro: 'doktor', temelAlan: 'x', doktoraTarihi: '2018-06-01', docentlikTarihi: null,
});

describe('Filtre', () => {
  test('kod veya kategori eşleşmesi', () => {
    const filtre = new Filtre({ kodlar: ['A-1a'], kategoriler: ['C'] });
    expect(filtre.eslesir(pf('A-1a'), aday)).toBe(true);
    expect(filtre.eslesir(pf('C-2'), aday)).toBe(true);
    expect(filtre.eslesir(pf('B-1'), aday)).toBe(false);
    expect(filtre.nedenler(pf('B-1'), aday)).toEqual(['türü bu koşulda sayılmıyor']);
  });

  test('boş filtre tüm türleri eşler ve aday null olabilir', () => {
    expect(new Filtre().eslesir(pf('Z-9'), null)).toBe(true);
  });

  test('bilinmeyen anahtarlar yok sayılır', () => {
    const f = new Filtre({ kodlar: ['A-1a'], esik: 5, baska: 1 });
    expect(f.eslesir(pf('A-1a'), null)).toBe(true);
  });

  test('doktora sınırı: önceki eser nedeniyle reddedilir', () => {
    expect(new Filtre({ tarihSiniri: 'doktora' }).nedenler(pf('A-1a', { tarih: '2017-01-01' }), aday))
      .toEqual(['doktora tarihinden önce']);
  });

  test('doktora ve doçentlik tarihiyle aynı gün yayımlanan eser sayılır, bir gün öncesi sayılmaz', () => {
    const a = Aday.olustur({ kadro: 'x', temelAlan: 'x', doktoraTarihi: '2018-06-01', docentlikTarihi: '2022-03-10' });
    const uyar = (sinir, tarih) => new Filtre({ tarihSiniri: sinir }).eslesir(pf('A-1a', { tarih }), a);
    expect([uyar('doktora', '2018-05-31'), uyar('doktora', '2018-06-01'), uyar('doktora', '2018-06-02')]).toEqual([false, true, true]);
    expect([uyar('docentlik', '2022-03-09'), uyar('docentlik', '2022-03-10')]).toEqual([false, true]);
  });

  test('son atama tarihinde (Madde 8) aynı gün sayılmaz: faaliyet kesin olarak sonra olmalıdır', () => {
    const a = Aday.olustur({ kadro: 'x', temelAlan: 'x', sonAtamaTarihi: '2024-01-15' });
    const uyar = (tarih) => new Filtre({ tarihSiniri: 'sonAtama' }).eslesir(pf('A-1a', { tarih }), a);
    expect([uyar('2024-01-15'), uyar('2024-01-16')]).toEqual([false, true]);
  });

  test('doçentlik tarihi null iken docentlik sınırı çökmez, gerekçe verir', () => {
    expect(new Filtre({ tarihSiniri: 'docentlik' }).nedenler(pf('A-1a', { tarih: '2024-01-01' }), aday))
      .toEqual(['doçentlik tarihi girilmemiş']);
  });

  test('doçentlik sınırından önceki eser reddedilir', () => {
    const a = Aday.olustur({ kadro: 'doçent', temelAlan: 'x', docentlikTarihi: '2020-01-01' });
    expect(new Filtre({ tarihSiniri: 'docentlik' }).nedenler(pf('A-1a', { tarih: '2019-01-01' }), a))
      .toEqual(['doçentlik tarihinden önce']);
  });

  test('son atama sınırı: tarih yoksa ya da öncesindeyse gerekçe verir, sonrasını sayar (Madde 8)', () => {
    const f = new Filtre({ tarihSiniri: 'sonAtama' });
    expect(f.nedenler(pf('A-1a', { tarih: '2024-01-01' }), aday)).toEqual(['son atama tarihi girilmemiş']);
    const a = Aday.olustur({ kadro: 'DR_OGR_YENIDEN', temelAlan: 'x', sonAtamaTarihi: '2023-09-01' });
    expect(f.nedenler(pf('A-1a', { tarih: '2023-09-01' }), a)).toEqual(['son atama tarihinden önce']);
    expect(f.eslesir(pf('A-1a', { tarih: '2023-09-02' }), a)).toBe(true);
  });

  test('tarihi olmayan faaliyet tarih sınırlı filtrede sayılmaz', () => {
    expect(new Filtre({ tarihSiniri: 'doktora' }).nedenler(pf('A-1a'), aday)).toEqual(['tarih girilmemiş']);
  });

  test('kendiTezindenHaric', () => {
    const f = new Filtre({ kendiTezindenHaric: true });
    expect(f.nedenler(pf('A-1a', { ozellikler: { kendiTezinden: true } }), aday))
      .toEqual(['kendi tezinden üretilmiş']);
    expect(f.eslesir(pf('A-1a'), aday)).toBe(true);
  });

  test('tüm nedenler sırayla döner: tür, tarih, tez', () => {
    const f = new Filtre({ kodlar: ['A-1a'], tarihSiniri: 'doktora', kendiTezindenHaric: true });
    expect(f.nedenler(pf('B-1', { tarih: '2017-01-01', ozellikler: { kendiTezinden: true } }), aday))
      .toEqual(['türü bu koşulda sayılmıyor', 'doktora tarihinden önce', 'kendi tezinden üretilmiş']);
  });
});

describe('Havuz', () => {
  test('kullanılanlar varsayılan olarak dışarıda, kullanilanlarDahil ile içeride', () => {
    const h = new Havuz([pf('A-1a', { id: 'x' }, 90), pf('A-1b', { id: 'y' }, 60)]);
    h.kullan(['x']);
    expect(h.kullanildiMi('x')).toBe(true);
    expect(h.kullanildiMi('y')).toBe(false);
    expect(h.uygunlar(new Filtre(), aday).map((p) => p.id)).toEqual(['y']);
    expect(h.toplam(new Filtre(), aday, { kullanilanlarDahil: true })).toBe(150);
    expect(h.uygunlar(new Filtre(), aday, { kullanilanlarDahil: true }).map((p) => p.id)).toEqual(['x', 'y']);
  });

  test('Havuz.toplam ondalık hatasını yuvarlar', () => {
    const h = new Havuz([pf('A-1a', {}, 61.1), pf('A-1b', {}, 8.9)]);
    expect(h.toplam(new Filtre(), aday)).toBe(70);
  });

  test('toplam yalnızca filtreye uyanları sayar', () => {
    const h = new Havuz([pf('A-1a', {}, 10), pf('B-1', {}, 20)]);
    expect(h.toplam(new Filtre({ kategoriler: ['B'] }), aday)).toBe(20);
  });
});

describe('Filtre: ozellikSuzgeci (beyan edilen seçenek / özelliğe göre süzme)', () => {
  // Madde 11b vb. "C-2 (BKCI, Scopus)": C-2 yalnız dizin beyanı BKCI / Scopus olan kayıtlarda sayılır.
  const filtre = new Filtre({ kodlar: ['A-1a', 'C-2'], ozellikSuzgeci: { 'C-2': { secenek: ['bkciScopus'] } } });

  test('uygulanır: süzgeçteki koda ait kayıt yalnız izinli seçenekle sayılır', () => {
    expect(filtre.eslesir(pf('C-2', { secenek: 'bkciScopus' }), aday)).toBe(true);
    expect(filtre.nedenler(pf('C-2', { secenek: 'ecmPqecJstorDoab' }), aday))
      .toEqual(['seçenek (dizin / tür) beyanı bu koşulda sayılmıyor']);
    expect(filtre.eslesir(pf('C-2'), aday)).toBe(false);
  });

  test('uygulanmaz: süzgeçte olmayan kodlar etkilenmez', () => {
    expect(filtre.eslesir(pf('A-1a', { secenek: 'herhangi' }), aday)).toBe(true);
  });

  test('ozellikler alanına göre süzme (ör. patent durumu) ve birden çok alanın hepsi aranır', () => {
    const f = new Filtre({ ozellikSuzgeci: { 'L-1': { secenek: ['patent'], durum: ['tescil', 'ticari'] } } });
    expect(f.eslesir(pf('L-1', { secenek: 'patent', ozellikler: { durum: 'ticari' } }), aday)).toBe(true);
    expect(f.nedenler(pf('L-1', { secenek: 'patent', ozellikler: { durum: 'basvuru' } }), aday))
      .toEqual(['durum beyanı bu koşulda sayılmıyor']);
    expect(f.nedenler(pf('L-1', { secenek: 'tasarim', ozellikler: { durum: 'basvuru' } }), aday)).toHaveLength(2);
  });

  test('geçersiz süzgeç tanımı hata verir', () => {
    expect(() => new Filtre({ ozellikSuzgeci: [] })).toThrow('ozellikSuzgeci');
    expect(() => new Filtre({ ozellikSuzgeci: { 'C-2': { secenek: 'bkciScopus' } } })).toThrow('ozellikSuzgeci');
    expect(() => new Filtre({ ozellikSuzgeci: { 'C-2': [] } })).toThrow('ozellikSuzgeci');
  });
});
