// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { Filtre } from '../../frontend/js/hesaplama/modeller/Filtre.js';
import { Havuz } from '../../frontend/js/hesaplama/modeller/Havuz.js';
import { KosulSonucu } from '../../frontend/js/hesaplama/modeller/KosulSonucu.js';
import { Kosul } from '../../frontend/js/hesaplama/kosul/Kosul.js';
import { MinPuanKosulu } from '../../frontend/js/hesaplama/kosul/MinPuanKosulu.js';
import { MinAdetKosulu } from '../../frontend/js/hesaplama/kosul/MinAdetKosulu.js';
import { IkameliPuanKosulu } from '../../frontend/js/hesaplama/kosul/IkameliPuanKosulu.js';
import { BeyanKosulu } from '../../frontend/js/hesaplama/kosul/BeyanKosulu.js';
import { BirindenBiriKosulu } from '../../frontend/js/hesaplama/kosul/BirindenBiriKosulu.js';

function pf(id, kod, puan) {
  return new PuanliFaaliyet(Faaliyet.olustur({ id, kod }), puan);
}
const aday = Aday.olustur({
  kadro: 'doktor', temelAlan: 'x', doktoraTarihi: '2018-06-01', docentlikTarihi: null,
});
const filtreA = new Filtre({ kategoriler: ['A'] });

describe('KosulSonucu', () => {
  test('sağlanmadıysa eksik ve varsayılan mesaj', () => {
    const s = new KosulSonucu({ maddeNo: '1', aciklama: 'x', gerekli: 10, mevcut: 4.5, saglandi: false });
    expect(s.eksik).toBe(5.5);
    expect(s.mesaj()).toBe('Bu koşul için 10 gerekmektedir, mevcut değeriniz 4,5.');
  });

  test('sağlandıysa eksik 0 ve mesaj boş', () => {
    const s = new KosulSonucu({ maddeNo: '1', aciklama: 'x', gerekli: 10, mevcut: 12, saglandi: true });
    expect(s.eksik).toBe(0);
    expect(s.mesaj()).toBe('');
  });

  test('toJSON düz veri döner, alt sonuçlar da dönüştürülür', () => {
    const alt = new KosulSonucu({ maddeNo: '1a', aciklama: 'alt', gerekli: 1, mevcut: 0, saglandi: false });
    const s = new KosulSonucu({
      maddeNo: '1', aciklama: 'x', gerekli: 2, mevcut: 1, saglandi: false,
      kullanilanlar: ['f1'], altSonuclar: [alt], detay: { a: 1 },
    });
    const j = s.toJSON();
    expect(Object.keys(j).sort()).toEqual([
      'aciklama', 'altSonuclar', 'detay', 'eksik', 'gerekli', 'kullanilanlar',
      'maddeNo', 'mesaj', 'mevcut', 'saglandi',
    ]);
    expect(j.kullanilanlar).toEqual(['f1']);
    expect(j.detay).toEqual({ a: 1 });
    expect(j.altSonuclar[0]).toMatchObject({ maddeNo: '1a', eksik: 1 });
    expect(j.altSonuclar[0]).not.toBeInstanceOf(KosulSonucu);
  });
});

describe('Kosul', () => {
  test('Kosul doğrudan oluşturulamaz', () => {
    expect(() => new Kosul({ maddeNo: '1', filtre: filtreA })).toThrow(/soyut/);
  });
});

describe('MinPuanKosulu', () => {
  test('Madde 11g: toplam 352, eşik 400 → sağlanmadı, eksik 48, mesaj', () => {
    const k = new MinPuanKosulu({
      maddeNo: '11g',
      filtre: new Filtre({ kategoriler: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'M'] }),
      esik: 400,
      mesajSablonu: "Bu koşul için {gerekli} puan gerekmektedir, mevcut puanınız {mevcut}'dir.",
    });
    const s = k.degerlendir(new Havuz([pf('1', 'A-1a', 200), pf('2', 'K-3', 152)]), aday);
    expect(s.toJSON()).toMatchObject({ gerekli: 400, mevcut: 352, saglandi: false, eksik: 48 });
    expect(s.mesaj()).toBe("Bu koşul için 400 puan gerekmektedir, mevcut puanınız 352'dir.");
  });

  test('Madde 8: eşik beyan çarpanıyla ölçeklenir (3 atama yılı × 25 = 75)', () => {
    const k = new MinPuanKosulu({ maddeNo: '8', filtre: filtreA, esik: 25, esikCarpaniBeyan: 'ATAMA_YIL' });
    const a = Aday.olustur({ kadro: 'doktor', temelAlan: 'x', beyanlar: { ATAMA_YIL: 3 } });
    const s = k.degerlendir(new Havuz([pf('1', 'A-1a', 80)]), a);
    expect(s.toJSON()).toMatchObject({ gerekli: 75, mevcut: 80, saglandi: true });
    const az = k.degerlendir(new Havuz([pf('1', 'A-1a', 60)]), a);
    expect(az.toJSON()).toMatchObject({ gerekli: 75, mevcut: 60, saglandi: false, eksik: 15 });
  });

  test('Madde 8: tüketen koşul ölçeklenmiş eşikte durur', () => {
    const k = new MinPuanKosulu({ maddeNo: '8', filtre: filtreA, esik: 25, esikCarpaniBeyan: 'ATAMA_YIL', tuketir: true });
    const a = Aday.olustur({ kadro: 'doktor', temelAlan: 'x', beyanlar: { ATAMA_YIL: 3 } });
    const s = k.degerlendir(new Havuz([pf('a40', 'A-1a', 40), pf('a50', 'A-1a', 50), pf('a30', 'A-1a', 30)]), a);
    expect(s.toJSON()).toMatchObject({ gerekli: 75, mevcut: 90, kullanilanlar: ['a50', 'a40'] });
  });

  test('Madde 8: beyan eksik, sayı değil ya da 0 ise koşul sağlanmaz, eşik ölçeklenmez', () => {
    const k = new MinPuanKosulu({ maddeNo: '8', filtre: filtreA, esik: 25, esikCarpaniBeyan: 'ATAMA_YIL', tuketir: true });
    for (const beyanlar of [{}, { ATAMA_YIL: 'x' }, { ATAMA_YIL: 0 }, { ATAMA_YIL: -2 }]) {
      const a = Aday.olustur({ kadro: 'doktor', temelAlan: 'x', beyanlar });
      const s = k.degerlendir(new Havuz([pf('1', 'A-1a', 500)]), a);
      expect(s.toJSON()).toMatchObject({ gerekli: 25, saglandi: false, detay: { esikCarpaniEksik: true } });
      expect(s.kullanilanlar).toEqual([]);
    }
  });

  test('tüketen koşul yalnızca eşiğe yetecek kadar eser alır, yüksek puanlıdan başlar', () => {
    const havuz = new Havuz([pf('a45', 'A-1a', 45), pf('a90', 'A-1a', 90), pf('a60', 'A-1a', 60)]);
    const k = new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 100, tuketir: true });
    const s = k.degerlendir(havuz, aday);
    expect(s.saglandi).toBe(true);
    expect(s.mevcut).toBe(150);
    expect(s.kullanilanlar).toEqual(['a90', 'a60']);
    expect(havuz.kullanildiMi('a90')).toBe(true);
    expect(havuz.kullanildiMi('a60')).toBe(true);
    expect(havuz.kullanildiMi('a45')).toBe(false);
  });

  test('sıralama kararlıdır ve havuz listesini değiştirmez', () => {
    const havuz = new Havuz([pf('x1', 'A-1a', 10), pf('x2', 'A-1a', 10), pf('x3', 'A-1a', 20)]);
    const k = new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 100, tuketir: true });
    const s = k.degerlendir(havuz, aday);
    expect(s.kullanilanlar).toEqual(['x3', 'x1', 'x2']);
    expect(havuz.liste.map((p) => p.id)).toEqual(['x1', 'x2', 'x3']);
  });

  test('eşiğe ulaşılamazsa tüketen koşul hepsini alır', () => {
    const havuz = new Havuz([pf('a', 'A-1a', 10), pf('b', 'A-1a', 20)]);
    const s = new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 100, tuketir: true }).degerlendir(havuz, aday);
    expect(s.saglandi).toBe(false);
    expect(s.kullanilanlar).toEqual(['b', 'a']);
  });

  test('toplam yuvarlanarak biriktirilir', () => {
    const havuz = new Havuz([pf('a', 'A-1a', 0.1), pf('b', 'A-1a', 0.2)]);
    const s = new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 0.3 }).degerlendir(havuz, aday);
    expect(s.mevcut).toBe(0.3);
    expect(s.saglandi).toBe(true);
  });

  test('sonraki tüketen koşul kullanılmış eseri görmez, tüketmeyen koşul görür', () => {
    const havuz = new Havuz([pf('a90', 'A-1a', 90), pf('a60', 'A-1a', 60)]);
    const ilk = new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 80, tuketir: true });
    ilk.degerlendir(havuz, aday);
    const tuketen = new MinPuanKosulu({ maddeNo: '2', filtre: filtreA, esik: 50, tuketir: true });
    const tuketmeyen = new MinPuanKosulu({ maddeNo: '3', filtre: filtreA, esik: 50 });
    expect(tuketmeyen.degerlendir(havuz, aday)).toMatchObject({ mevcut: 150, saglandi: true });
    expect(tuketen.degerlendir(havuz, aday)).toMatchObject({ mevcut: 60, kullanilanlar: ['a60'] });
  });

  test('kullanilanlarDahil: tüketen koşul kullanılmış eseri de görür ve kendi seçtiklerini tüketir', () => {
    const havuz = new Havuz([pf('a90', 'A-1a', 90), pf('a60', 'A-1a', 60), pf('a10', 'A-1a', 10)]);
    havuz.kullan(['a90']);
    const k = new MinPuanKosulu({ maddeNo: '9b', filtre: filtreA, esik: 100, tuketir: true, kullanilanlarDahil: true });
    expect(k.kullanilanlarDahil).toBe(true);
    expect(k.degerlendir(havuz, aday)).toMatchObject({ mevcut: 150, kullanilanlar: ['a90', 'a60'], saglandi: true });
    expect([havuz.kullanildiMi('a60'), havuz.kullanildiMi('a10')]).toEqual([true, false]);
  });

  test('kullanilanlarDahil: kullanılmış eser yeterliyse taze eser tüketilmez', () => {
    const havuz = new Havuz([pf('taze90', 'A-1a', 90), pf('kul60', 'A-1a', 60)]);
    havuz.kullan(['kul60']);
    const k = new MinPuanKosulu({ maddeNo: '9b', filtre: filtreA, esik: 50, tuketir: true, kullanilanlarDahil: true });
    expect(k.degerlendir(havuz, aday)).toMatchObject({ mevcut: 60, kullanilanlar: ['kul60'], saglandi: true });
    expect(havuz.kullanildiMi('taze90')).toBe(false);
  });

  test('kullanilanlarDahil varsayılanı false', () => {
    expect(new MinPuanKosulu({ maddeNo: '1', filtre: filtreA, esik: 1 }).kullanilanlarDahil).toBe(false);
  });
});

describe('MinAdetKosulu', () => {
  test('adet sayılır, eşik sağlanır', () => {
    const havuz = new Havuz([pf('a', 'A-1a', 5), pf('b', 'A-2', 6), pf('c', 'A-2', 7)]);
    const s = new MinAdetKosulu({ maddeNo: '1', filtre: filtreA, adet: 2 }).degerlendir(havuz, aday);
    expect(s).toMatchObject({ gerekli: 2, mevcut: 3, saglandi: true });
  });

  test('alt şart sağlanmazsa adet yetse de sağlanmadı', () => {
    const havuz = new Havuz([pf('a', 'A-2', 5), pf('b', 'A-2', 6)]);
    const k = new MinAdetKosulu({
      maddeNo: '1', filtre: filtreA, adet: 2, altSart: { kodlar: ['A-1a'], adet: 1 },
    });
    const s = k.degerlendir(havuz, aday);
    expect(s.mevcut).toBe(2);
    expect(s.saglandi).toBe(false);
    expect(s.detay).toEqual({ altSartGerekli: 1, altSartMevcut: 0 });
  });

  test('tüketen adet koşulu alt şart kodlularını önce seçer ve tam adet tüketir', () => {
    const havuz = new Havuz([
      pf('b1', 'A-2', 50), pf('b2', 'A-2', 40), pf('a1', 'A-1a', 10), pf('a2', 'A-1a', 5),
    ]);
    const k = new MinAdetKosulu({
      maddeNo: '1', filtre: filtreA, adet: 2, tuketir: true, altSart: { kodlar: ['A-1a'], adet: 1 },
    });
    const s = k.degerlendir(havuz, aday);
    expect(s.saglandi).toBe(true);
    expect(s.mevcut).toBe(2);
    expect(s.kullanilanlar).toEqual(['a1', 'b1']);
    expect(havuz.kullanildiMi('b2')).toBe(false);
    expect(havuz.kullanildiMi('a2')).toBe(false);
  });

  test('tüketmeyen koşul tüm adaylari sayar', () => {
    const havuz = new Havuz([pf('a', 'A-1a', 5), pf('b', 'A-1a', 6), pf('c', 'A-1a', 7)]);
    const s = new MinAdetKosulu({ maddeNo: '1', filtre: filtreA, adet: 2 }).degerlendir(havuz, aday);
    expect(s.mevcut).toBe(3);
    expect(havuz.kullanilanlar.size).toBe(0);
  });

  test('kullanilanlarDahil: tüketen adet koşulu kullanılmış eseri de sayar', () => {
    const havuz = new Havuz([pf('a', 'A-1a', 5), pf('b', 'A-1a', 6)]);
    havuz.kullan(['b']);
    const s = new MinAdetKosulu({ maddeNo: '1', filtre: filtreA, adet: 2, tuketir: true, kullanilanlarDahil: true })
      .degerlendir(havuz, aday);
    expect(s).toMatchObject({ mevcut: 2, saglandi: true, kullanilanlar: ['b', 'a'] });
    expect(havuz.kullanildiMi('a')).toBe(true);
  });
});

function pft(id, kod, puan, tarih) {
  return new PuanliFaaliyet(Faaliyet.olustur({ id, kod, tarih }), puan);
}
const ikameAday = Aday.olustur({
  kadro: 'doktor', temelAlan: 'x', doktoraTarihi: '2018-06-01', docentlikTarihi: null,
});
const BF = ['B', 'C', 'D', 'E', 'F'];
function ikameliKosul(p = {}) {
  return new IkameliPuanKosulu({
    maddeNo: '11d',
    filtre: new Filtre({ kategoriler: BF }),
    esik: 70,
    ikameFiltre: new Filtre({ kategoriler: ['A'] }),
    altEsik: { esik: 35, tarihSiniri: 'doktora' },
    ...p,
  });
}

describe('IkameliPuanKosulu', () => {
  test('11d: B–F 61,2 + A ikamesi 8,8 = 70 → sağlandı', () => {
    const havuz = new Havuz([
      pft('b1', 'B-1', 40, '2019-01-01'), pft('d1', 'D-1', 21.2, '2020-01-01'),
      pft('a1', 'A-1a', 20, '2021-01-01'),
    ]);
    const s = ikameliKosul().degerlendir(havuz, ikameAday);
    expect(s.toJSON()).toMatchObject({ gerekli: 70, mevcut: 70, saglandi: true, eksik: 0 });
    expect(s.detay).toMatchObject({ ana: 61.2, ikame: 8.8, altEsikMevcut: 70 });
    expect(s.kullanilanlar).toEqual(['b1', 'd1', 'a1']);
  });

  test('11d: alt eşik (35 doktora sonrası) sağlanmazsa toplam yetse de sağlanmadı', () => {
    const havuz = new Havuz([
      pft('b1', 'B-1', 40, '2015-01-01'), pft('d1', 'D-1', 21.2, '2015-02-01'),
      pft('a1', 'A-1a', 20, '2021-01-01'),
    ]);
    const s = ikameliKosul().degerlendir(havuz, ikameAday);
    expect(s.mevcut).toBe(70);
    expect(s.saglandi).toBe(false);
    expect(s.detay.altEsikMevcut).toBe(8.8);
  });

  test('altEsik varsa tüketen koşul önce tarih sınırına uyanları seçer', () => {
    const havuz = new Havuz([
      pft('eski', 'B-1', 50, '2015-01-01'), pft('yeni', 'B-1', 30, '2020-01-01'),
      pft('yeni2', 'B-1', 10, '2020-06-01'),
    ]);
    const k = ikameliKosul({ esik: 45, altEsik: { esik: 40, tarihSiniri: 'doktora' }, tuketir: true });
    const s = k.degerlendir(havuz, ikameAday);
    expect(s.kullanilanlar).toEqual(['yeni', 'yeni2', 'eski']);
    expect(s.detay.altEsikMevcut).toBe(40);
    expect(havuz.kullanildiMi('eski')).toBe(true);
  });

  test.each([true, false])('altEsik varsa ikame adayları da tarih sınırına uyanlar önce seçilir (tuketir=%s)', (tuketir) => {
    const havuz = new Havuz([
      pft('b1', 'B-1', 30, '2015-01-01'), pft('d1', 'D-1', 10, '2020-01-01'),
      pft('aEski', 'A-1a', 40, '2016-01-01'), pft('aYeni', 'A-1a', 30, '2021-01-01'),
    ]);
    const k = ikameliKosul({ altEsik: { esik: 35, tarihSiniri: 'doktora' }, tuketir });
    const s = k.degerlendir(havuz, ikameAday);
    expect(s.saglandi).toBe(true);
    expect(s.detay.altEsikMevcut).toBe(40);
    expect(s.kullanilanlar).toEqual(['d1', 'b1', 'aYeni']);
  });

  test('11e: ikame yetersizse eksik doğru hesaplanır', () => {
    const havuz = new Havuz([pf('k1', 'K-1', 10), pf('a1', 'A-1a', 5)]);
    const k = new IkameliPuanKosulu({
      maddeNo: '11e', filtre: new Filtre({ kategoriler: ['K'] }), esik: 30,
      ikameFiltre: filtreA,
    });
    const s = k.degerlendir(havuz, ikameAday);
    expect(s.toJSON()).toMatchObject({ gerekli: 30, mevcut: 15, saglandi: false, eksik: 15 });
    expect(s.detay).toEqual({ ana: 10, ikame: 5, altEsikMevcut: null });
  });

  test('ana yeterliyse ikame alınmaz; ikame kısmen kullanılır', () => {
    const havuz = new Havuz([pf('k1', 'K-1', 25), pf('a1', 'A-1a', 8), pf('a2', 'A-1a', 9)]);
    const kur = (esik) => new IkameliPuanKosulu({
      maddeNo: '11e', filtre: new Filtre({ kategoriler: ['K'] }), esik, ikameFiltre: filtreA,
    });
    const s = kur(30).degerlendir(havuz, ikameAday);
    expect(s.detay.ikame).toBe(5);
    expect(s.kullanilanlar).toEqual(['k1', 'a2']);
    const tam = kur(20).degerlendir(havuz, ikameAday);
    expect(tam.detay).toEqual({ ana: 25, ikame: 0, altEsikMevcut: null });
    expect(tam.kullanilanlar).toEqual(['k1']);
  });

  test('tüketen ikameli koşul yalnızca seçtiklerini tüketir', () => {
    const havuz = new Havuz([pf('k1', 'K-1', 10), pf('a1', 'A-1a', 20), pf('a2', 'A-1a', 3)]);
    const k = new IkameliPuanKosulu({
      maddeNo: '11e', filtre: new Filtre({ kategoriler: ['K'] }), esik: 25,
      ikameFiltre: filtreA, tuketir: true,
    });
    const s = k.degerlendir(havuz, ikameAday);
    expect(s.saglandi).toBe(true);
    expect(s.kullanilanlar).toEqual(['k1', 'a1']);
    expect(havuz.kullanildiMi('a2')).toBe(false);
  });

  test('kullanilanlarDahil: ana havuzda kullanılmış eser önce gelir, taze eser tüketilmez', () => {
    const havuz = new Havuz([pf('taze', 'C-1', 90), pf('kul', 'C-1', 60)]);
    havuz.kullan(['kul']);
    const k = new IkameliPuanKosulu({
      maddeNo: '11d', filtre: new Filtre({ kategoriler: ['C'] }), esik: 50,
      ikameFiltre: filtreA, tuketir: true, kullanilanlarDahil: true,
    });
    const s = k.degerlendir(havuz, ikameAday);
    expect(s.kullanilanlar).toEqual(['kul']);
    expect(s.saglandi).toBe(true);
    expect(havuz.kullanildiMi('taze')).toBe(false);
  });

  test('kullanilanlarDahil yalnız ana adaylara uygulanır; ikame kullanılmış eseri görmez', () => {
    const havuz = new Havuz([pf('c1', 'C-1', 30), pf('b1', 'B-1', 20), pf('a1', 'A-1a', 50), pf('a2', 'A-1a', 15)]);
    havuz.kullan(['c1', 'a1']);
    const k = new IkameliPuanKosulu({
      maddeNo: '11d', filtre: new Filtre({ kategoriler: ['B', 'C'] }), esik: 70,
      ikameFiltre: filtreA, tuketir: true, kullanilanlarDahil: true,
    });
    const s = k.degerlendir(havuz, ikameAday);
    // Ana: c1 (kullanılmış ama görünür) 30 + b1 20 = 50; ikame: a1 kullanılmış, a2 15 → 65.
    expect(s.detay).toMatchObject({ ana: 50, ikame: 15 });
    expect(s.kullanilanlar).toEqual(['c1', 'b1', 'a2']);
    expect(s.saglandi).toBe(false);
  });
});

describe('BeyanKosulu', () => {
  const dilKosulu = () => new BeyanKosulu({
    maddeNo: '11i', filtre: new Filtre(), beyanKodu: 'DIL_PUANI',
    beklenen: { min: 65, alternatif: { beyanKodu: 'YABANCI_DIL_BOLUM', esit: true, min: 85 } },
  });
  const adayBeyan = (beyanlar) => Aday.olustur({ kadro: 'doktor', temelAlan: 'x', beyanlar });

  test('11i: dil puanı 72 ≥ 65 sağlandı; yabancı dil bölümünde 85 gerekir', () => {
    const havuz = new Havuz([]);
    const normal = dilKosulu().degerlendir(havuz, adayBeyan({ DIL_PUANI: 72 }));
    expect(normal).toMatchObject({ gerekli: 65, mevcut: 72, saglandi: true });
    expect(normal.detay).toEqual({ beyanKodu: 'DIL_PUANI', deger: 72 });
    const yabanci = dilKosulu().degerlendir(havuz, adayBeyan({ DIL_PUANI: 72, YABANCI_DIL_BOLUM: true }));
    expect(yabanci).toMatchObject({ gerekli: 85, mevcut: 72, saglandi: false });
    const yeterli = dilKosulu().degerlendir(havuz, adayBeyan({ DIL_PUANI: 90, YABANCI_DIL_BOLUM: true }));
    expect(yeterli.saglandi).toBe(true);
  });

  test('11f: DERS_VEYA_TEZ beyanı yoksa sağlanmadı, mevcut 0', () => {
    const k = new BeyanKosulu({
      maddeNo: '11f', filtre: new Filtre(), beyanKodu: 'DERS_VEYA_TEZ', beklenen: { esit: true },
    });
    const yok = k.degerlendir(new Havuz([]), adayBeyan({}));
    expect(yok).toMatchObject({ gerekli: 1, mevcut: 0, saglandi: false });
    expect(yok.detay).toEqual({ beyanKodu: 'DERS_VEYA_TEZ', deger: undefined });
    const varOlan = k.degerlendir(new Havuz([]), adayBeyan({ DERS_VEYA_TEZ: true }));
    expect(varOlan).toMatchObject({ gerekli: 1, mevcut: 1, saglandi: true });
  });

  test('sayısal olmayan beyan min için 0 sayılır ve havuzu tüketmez', () => {
    const k = new BeyanKosulu({
      maddeNo: 'x', filtre: new Filtre(), beyanKodu: 'AY', beklenen: { min: 6 }, tuketir: true,
    });
    const havuz = new Havuz([pf('a', 'A-1a', 5)]);
    expect(k.degerlendir(havuz, adayBeyan({ AY: 'abc' }))).toMatchObject({ mevcut: 0, saglandi: false });
    expect(havuz.kullanilanlar.size).toBe(0);
  });
});

describe('BirindenBiriKosulu', () => {
  test('Madde 7: üç alt koşuldan biri yeterli, altSonuclar üçü de', () => {
    const adayB = Aday.olustur({ kadro: 'doktor', temelAlan: 'x', beyanlar: { POSTDOK_AY: 8 } });
    const havuz = new Havuz([pf('a', 'A-1a', 10)]);
    const k = new BirindenBiriKosulu({
      maddeNo: '7', filtre: new Filtre(),
      altKosullar: [
        new MinPuanKosulu({ maddeNo: '7.1', filtre: filtreA, esik: 100 }),
        new BeyanKosulu({
          maddeNo: '7.2', filtre: new Filtre(), beyanKodu: 'POSTDOK_AY', beklenen: { min: 6 },
        }),
        new MinAdetKosulu({ maddeNo: '7.3', filtre: filtreA, adet: 1 }),
      ],
    });
    const s = k.degerlendir(havuz, adayB);
    expect(s).toMatchObject({ gerekli: 1, mevcut: 1, saglandi: true });
    expect(s.altSonuclar.map((x) => x.maddeNo)).toEqual(['7.1', '7.2', '7.3']);
    expect(s.altSonuclar.map((x) => x.saglandi)).toEqual([false, true, true]);
    expect(s.detay).toEqual({ saglayan: '7.2' });
  });

  test('hiçbiri sağlanmazsa mevcut 0, saglayan null; tüketmeyi zorla kapatır', () => {
    const k = new BirindenBiriKosulu({
      maddeNo: '7', filtre: new Filtre(), tuketir: true,
      altKosullar: [new MinAdetKosulu({ maddeNo: '7.1', filtre: filtreA, adet: 1 })],
    });
    expect(k.tuketir).toBe(false);
    const s = k.degerlendir(new Havuz([]), aday);
    expect(s).toMatchObject({ gerekli: 1, mevcut: 0, saglandi: false });
    expect(s.detay).toEqual({ saglayan: null });
  });
});
