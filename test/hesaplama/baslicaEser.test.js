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
