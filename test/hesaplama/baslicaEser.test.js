// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { Filtre } from '../../frontend/js/hesaplama/modeller/Filtre.js';
import { Havuz } from '../../frontend/js/hesaplama/modeller/Havuz.js';
import { BaslicaEserTanimi } from '../../frontend/js/hesaplama/kosul/BaslicaEserTanimi.js';
import { BaslicaEserKosulu } from '../../frontend/js/hesaplama/kosul/BaslicaEserKosulu.js';

function pf(id, kod, puan, ek = {}) {
  return new PuanliFaaliyet(
    Faaliyet.olustur({ id, kod, tarih: '2020-01-01', baslicaEser: true, ...ek }),
    puan,
  );
}
const aday = Aday.olustur({
  kadro: 'doktor', temelAlan: 'x', doktoraTarihi: '2018-06-01', docentlikTarihi: '2021-01-01',
});
const tanim = new BaslicaEserTanimi({
  temelAlan: 'x',
  kadroGrubu: 'doktor',
  secenekler: [
    { kodlar: ['A-1a'], gerekliAdet: null, sartlar: { herhangiBiri: ['tekYazar'] } },
    { kodlar: ['A-1b'], gerekliAdet: null, sartlar: { herhangiBiri: ['danismaniIle', 'kProjesinden'] } },
    { kodlar: ['A-3a'], gerekliAdet: 3, sartlar: { herhangiBiri: [] } },
    { kodlar: ['M-1', 'M-3'], gerekliAdet: null, sartlar: {} },
  ],
});
function kosul(ek = {}) {
  return new BaslicaEserKosulu({
    maddeNo: '11a', filtre: new Filtre({ tarihSiniri: 'doktora' }), adet: 2, tanim, tuketir: true, ...ek,
  });
}
const tekliTanim = new BaslicaEserTanimi({
  temelAlan: 'x', kadroGrubu: 'doktor',
  secenekler: [{
    kodlar: ['A-1a', 'A-1b', 'M-1', 'M-3'], gerekliAdet: null, sartlar: { herhangiBiri: ['tekYazar'] },
  }],
});

describe('BaslicaEserTanimi', () => {
  test('bilinmeyen şart hata verir', () => {
    expect(() => new BaslicaEserTanimi({
      temelAlan: 'x', kadroGrubu: 'y',
      secenekler: [{ kodlar: ['A-1a'], gerekliAdet: null, sartlar: { herhangiBiri: ['uydur'] } }],
    })).toThrow('Bilinmeyen başlıca eser şartı: uydur');
  });

  test('kod hiçbir seçenekte yoksa neden döner', () => {
    expect(tanim.degerlendirEser(pf('x', 'K-3', 1))).toEqual({
      uygun: false, secenekIndeksi: null, nedenler: ['başlıca eser türlerinden değil'],
    });
  });

  test('herhangiBiri boşsa şart aranmaz', () => {
    expect(tanim.degerlendirEser(pf('x', 'A-3a', 1)))
      .toEqual({ uygun: true, secenekIndeksi: 2, nedenler: [] });
  });

  test('şartlardan biri sağlanırsa uygun', () => {
    const r = tanim.degerlendirEser(pf('x', 'A-1b', 1, { yazarSayisi: 3, ozellikler: { kProjesinden: true } }));
    expect(r).toEqual({ uygun: true, secenekIndeksi: 1, nedenler: [] });
  });

  test('hiçbiri sağlanmazsa tüm ret metinleri sırayla döner', () => {
    const r = tanim.degerlendirEser(pf('x', 'A-1b', 1, { yazarSayisi: 3 }));
    expect(r.nedenler).toEqual(['danışmanı ile yazılmamış', 'K projesinden üretilmemiş']);
    expect(r.uygun).toBe(false);
  });

  test('enFazla3Yazar: en çok üç yazarlı kitap uygun, dört yazarlı reddedilir (Tablo 2, C)', () => {
    const kitap = new BaslicaEserTanimi({
      temelAlan: 'x', kadroGrubu: 'y',
      secenekler: [{ kodlar: ['C-1'], gerekliAdet: null, sartlar: { herhangiBiri: ['enFazla3Yazar'] } }],
    });
    for (const yazarSayisi of [1, 3]) {
      expect(kitap.degerlendirEser(pf('x', 'C-1', 1, { yazarSayisi })), String(yazarSayisi))
        .toEqual({ uygun: true, secenekIndeksi: 0, nedenler: [] });
    }
    expect(kitap.degerlendirEser(pf('x', 'C-1', 1, { yazarSayisi: 4 })))
      .toEqual({ uygun: false, secenekIndeksi: 0, nedenler: ['üçten fazla yazarlı'] });
  });
});

describe('BaslicaEserKosulu', () => {
  test('11a: işaretli 2 uygun eser → 2/2 sağlandı ve tüketildi', () => {
    const havuz = new Havuz([
      pf('a1', 'A-1a', 50),
      pf('a2', 'A-1b', 40, { yazarSayisi: 2, yazarSirasi: 2, ozellikler: { danismaniIle: true } }),
    ]);
    const s = kosul({ tanim: new BaslicaEserTanimi({
      temelAlan: 'x', kadroGrubu: 'doktor',
      secenekler: [{
        kodlar: ['A-1a', 'A-1b'], gerekliAdet: null,
        sartlar: { herhangiBiri: ['tekYazar', 'danismaniIle'] },
      }],
    }) }).degerlendir(havuz, aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 2, mevcut: 2, saglandi: true });
    expect(s.kullanilanlar).toEqual(['a1', 'a2']);
    expect(havuz.kullanildiMi('a1')).toBe(true);
    expect(s.detay).toEqual({ secenekIndeksi: 0, uymayanlar: [] });
  });

  test('işaretlenmemiş uygun eser sayılmaz', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 50), pf('a2', 'A-1a', 40, { baslicaEser: false })]);
    const s = kosul({ tanim: tekliTanim }).degerlendir(havuz, aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 2, mevcut: 1, saglandi: false });
    expect(havuz.kullanildiMi('a2')).toBe(false);
  });

  test('uymayan eserin nedenleri sıralanır', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 50, { yazarSayisi: 3 }), pf('a2', 'K-3', 5)]);
    const s = kosul({
      tanim: new BaslicaEserTanimi({
        temelAlan: 'x', kadroGrubu: 'doktor',
        secenekler: [{
          kodlar: ['A-1a'], gerekliAdet: null,
          sartlar: { herhangiBiri: ['tekYazar', 'danismaniIle', 'kProjesinden'] },
        }],
      }),
    }).degerlendir(havuz, aday);
    expect(s.detay.uymayanlar[0]).toEqual({
      id: 'a1',
      nedenler: ['tek yazarlı değil', 'danışmanı ile yazılmamış', 'K projesinden üretilmemiş'],
    });
    expect(s.detay.uymayanlar[1]).toEqual({ id: 'a2', nedenler: ['başlıca eser türlerinden değil'] });
    expect(s.mevcut).toBe(0);
  });

  test('doktoradan önceki işaretli eser filtre nedeniyle reddedilir', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 50, { tarih: '2017-01-01' })]);
    const s = kosul({ tanim: tekliTanim }).degerlendir(havuz, aday);
    expect(s.detay.uymayanlar).toEqual([{ id: 'a1', nedenler: ['doktora tarihinden önce'] }]);
  });

  test('seçenek gerekliAdet ile adet geçersiz kılınır (A-3a için 3)', () => {
    const havuz = new Havuz([pf('a1', 'A-3a', 50), pf('a2', 'A-3a', 40)]);
    const s = kosul().degerlendir(havuz, aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 3, mevcut: 2, saglandi: false });
    expect(s.detay.secenekIndeksi).toBe(2);
  });

  test('M-1 ve M-3 toplamda bir sayılır', () => {
    const havuz = new Havuz([pf('m1', 'M-1', 50), pf('m3', 'M-3', 70)]);
    const s = kosul({ tanim: tekliTanim }).degerlendir(havuz, aday);
    expect(s.mevcut).toBe(1);
    expect(s.kullanilanlar).toEqual(['m3']);
  });

  test('kullanılmış eser değerlendirilmez', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 50), pf('a2', 'A-1a', 40)]);
    havuz.kullan(['a1']);
    const s = kosul({ tanim: tekliTanim }).degerlendir(havuz, aday);
    expect(s.mevcut).toBe(1);
    expect(s.detay.uymayanlar).toEqual([]);
  });

  test('tüketmeyen koşul eseri tüketmez; sağlayan seçenek tercih edilir', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 50), pf('b1', 'A-3a', 40)]);
    const s = kosul({ adet: 1, tuketir: false }).degerlendir(havuz, aday);
    expect(s.detay.secenekIndeksi).toBe(0);
    expect(s.saglandi).toBe(true);
    expect(havuz.kullanildiMi('a1')).toBe(false);
  });

  test('yalnızca gerekli sayıda eser tüketilir', () => {
    const havuz = new Havuz([pf('a1', 'A-1a', 10), pf('a2', 'A-1a', 30), pf('a3', 'A-1a', 20)]);
    const s = kosul({ tanim: tekliTanim }).degerlendir(havuz, aday);
    expect(s.kullanilanlar).toEqual(['a2', 'a3']);
    expect(s.mevcut).toBe(3);
    expect(havuz.kullanildiMi('a1')).toBe(false);
  });

  test('seçenek yoksa secenekIndeksi null', () => {
    const bos = new BaslicaEserTanimi({ temelAlan: 'x', kadroGrubu: 'y', secenekler: [] });
    const s = kosul({ tanim: bos }).degerlendir(new Havuz([pf('a1', 'A-1a', 5)]), aday);
    expect(s.detay.secenekIndeksi).toBeNull();
    expect(s.saglandi).toBe(false);
  });

  describe('profesörlük: enAzBiriSonra docentlik', () => {
    const k = () => kosul({ tanim: tekliTanim, enAzBiriSonra: 'docentlik' });
    test('hiçbiri doçentlik sonrası değilse sağlanmadı', () => {
      const havuz = new Havuz([pf('a1', 'A-1a', 50), pf('a2', 'A-1a', 40)]);
      const s = k().degerlendir(havuz, aday);
      expect(s.mevcut).toBe(2);
      expect(s.saglandi).toBe(false);
      expect(s.detay.enAzBiriSonraSaglandi).toBe(false);
    });
    test('seçilmeyen ama sonraki eser son seçimin yerine geçer', () => {
      const havuz = new Havuz([
        pf('a1', 'A-1a', 50), pf('a2', 'A-1a', 40), pf('a3', 'A-1a', 30, { tarih: '2022-01-01' }),
      ]);
      const s = k().degerlendir(havuz, aday);
      expect(s.saglandi).toBe(true);
      expect(s.kullanilanlar).toEqual(['a1', 'a3']);
      expect(s.detay.enAzBiriSonraSaglandi).toBe(true);
      expect(havuz.kullanildiMi('a2')).toBe(false);
    });
    test('seçenek verilmezse detayda anahtar yok', () => {
      const s = kosul({ tanim: tekliTanim }).degerlendir(new Havuz([pf('a1', 'A-1a', 5)]), aday);
      expect('enAzBiriSonraSaglandi' in s.detay).toBe(false);
    });
  });
});

describe('beyana dayalı başlıca eser seçenekleri (Madde 6, s. 4–5)', () => {
  const PATENT = { 'L-1': { secenek: ['patent'], durum: ['tescil', 'ticari'] }, 'L-2': { secenek: ['patent'], durum: ['tescil', 'ticari'] } };
  const tanimBeyan = new BaslicaEserTanimi({
    temelAlan: 'MIM_SOS_SAG', kadroGrubu: 'DOC_PROF',
    secenekler: [
      { kodlar: ['A-1a', 'A-3a'], gerekliAdet: null, sartlar: { herhangiBiri: ['tekYazar', 'ilkYazar'] } },
      { kodlar: ['C-2'], gerekliAdet: null, sartlar: { herhangiBiri: ['tekYazar'], ozellikSuzgeci: { 'C-2': { secenek: ['bkciScopus'] } } } },
      { kodlar: ['A-3b', 'D-1'], gerekliAdet: 3, sartlar: { herhangiBiri: ['tekYazar', 'danismaniIle'] } },
      { kodlar: ['L-1', 'L-2'], gerekliAdet: null, sartlar: { herhangiBiri: ['tekIsimli'], ozellikSuzgeci: PATENT } },
      { kodlar: ['L-1', 'L-2'], gerekliAdet: 2, sartlar: { ozellikSuzgeci: PATENT } },
    ],
  });
  const k = (adet) => new BaslicaEserKosulu({ maddeNo: '14a', filtre: new Filtre(), adet, tanim: tanimBeyan, tuketir: true });
  const patent = (id, ek = {}) => pf(id, 'L-1', 160, { secenek: 'patent', ozellikler: { durum: 'tescil', ...ek } });

  test('ilkYazar: yazar sırası 1 olan çok yazarlı makale uygun (1.3 "ilk sırada yer alan yazar"), değilse ret', () => {
    expect(tanimBeyan.degerlendirEser(pf('x', 'A-1a', 1, { yazarSayisi: 4, yazarSirasi: 1 })).uygun).toBe(true);
    expect(tanimBeyan.degerlendirEser(pf('x', 'A-1a', 1, { yazarSayisi: 4, yazarSirasi: 2 })).nedenler)
      .toEqual(['tek yazarlı değil', 'ilk sırada yazar değil']);
  });

  test('C-2 (BKCI, Scopus): yalnız dizin beyanı BKCI / Scopus olan tek yazarlı bölüm uygun', () => {
    expect(tanimBeyan.degerlendirEser(pf('x', 'C-2', 1, { secenek: 'bkciScopus' })).uygun).toBe(true);
    expect(tanimBeyan.degerlendirEser(pf('x', 'C-2', 1, { secenek: 'ecmPqecJstorDoab' })).nedenler)
      .toEqual(['seçenek (dizin / tür) beyanı bu koşulda sayılmıyor']);
    expect(tanimBeyan.degerlendirEser(pf('x', 'C-2', 1, { secenek: 'bkciScopus', yazarSayisi: 2 })).nedenler)
      .toEqual(['tek yazarlı değil']);
  });

  test('patent: tescilli tek isimli patent bir seçenekle, çok isimli patent diğer seçenekle uygun; başvuru ya da faydalı model değil', () => {
    expect(tanimBeyan.degerlendirEser(patent('p', { tekIsimli: true }))).toEqual({ uygun: true, secenekIndeksi: 3, nedenler: [] });
    expect(tanimBeyan.degerlendirEser(patent('p'))).toEqual({ uygun: true, secenekIndeksi: 4, nedenler: [] });
    const basvuru = tanimBeyan.degerlendirEser(patent('p', { durum: 'basvuru', tekIsimli: true }));
    expect(basvuru.uygun).toBe(false);
    expect(basvuru.nedenler).toEqual(['durum beyanı bu koşulda sayılmıyor']);
    expect(tanimBeyan.degerlendirEser(pf('p', 'L-1', 60, { secenek: 'faydaliModel', ozellikler: { durum: 'tescil' } })).uygun).toBe(false);
  });

  test('bilinmeyen şart ya da geçersiz süzgeç tanımı hata verir', () => {
    expect(() => new BaslicaEserTanimi({
      temelAlan: 'x', kadroGrubu: 'y', secenekler: [{ kodlar: ['C-2'], gerekliAdet: null, sartlar: { ozellikSuzgeci: { 'C-2': 'x' } } }],
    })).toThrow('ozellikSuzgeci');
  });

  test('Dr. (1 başlıca eser): tek isimli tescilli patent yeter; tek bir çok isimli patent yetmez, iki tane yeter', () => {
    const tek = k(1).degerlendir(new Havuz([patent('p1', { tekIsimli: true })]), aday);
    expect(tek.toJSON()).toMatchObject({ gerekli: 1, mevcut: 1, saglandi: true });
    const cok1 = k(1).degerlendir(new Havuz([patent('p1')]), aday);
    expect(cok1.toJSON()).toMatchObject({ gerekli: 2, mevcut: 1, saglandi: false });
    const cok2 = k(1).degerlendir(new Havuz([patent('p1'), patent('p2')]), aday);
    expect(cok2.toJSON()).toMatchObject({ gerekli: 2, mevcut: 2, saglandi: true });
    expect(cok2.detay.secenekIndeksi).toBe(4);
  });

  test('3 adet A-3b / D-1: doçentte (2 başlıca eser) 2 makale yetmez, 3 makale yeter', () => {
    const iki = [pf('a', 'A-3b', 20), pf('b', 'D-1', 20)];
    expect(k(2).degerlendir(new Havuz(iki), aday).toJSON()).toMatchObject({ gerekli: 3, mevcut: 2, saglandi: false });
    const uc = [...iki, pf('c', 'A-3b', 20)];
    const s = k(2).degerlendir(new Havuz(uc), aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 3, mevcut: 3, saglandi: true });
    expect(s.kullanilanlar).toHaveLength(3);
  });

  test('seçenek gerekliAdet koşulun adedinden azsa adet geçerlidir (profesör: 3 başlıca eser için 2 patent yetmez)', () => {
    const s = k(3).degerlendir(new Havuz([patent('p1'), patent('p2')]), aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 3, mevcut: 2, saglandi: false });
  });

  test('aynı kod birden çok seçenekte: her seçenek yalnız kendi şartını sağlayanları sayar', () => {
    // Çok isimli iki patent tek isimli seçeneğinde sayılmaz; tek isimli patent her iki seçenekte de sayılır.
    const s = k(1).degerlendir(new Havuz([patent('p1'), patent('p2', { tekIsimli: true })]), aday);
    expect(s.saglandi).toBe(true);
    expect(s.detay.secenekIndeksi).toBe(3);
    expect(s.kullanilanlar).toEqual(['p2']);
  });
});
