// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { Filtre } from '../../frontend/js/hesaplama/modeller/Filtre.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { baslikNormalle, kimlikNormalle } from '../../frontend/js/hesaplama/eserKimligi.js';
import { MukerrerEserKurali } from '../../frontend/js/hesaplama/tavan/MukerrerEserKurali.js';
import { MukerrerAtifKurali } from '../../frontend/js/hesaplama/tavan/MukerrerAtifKurali.js';
import { tavanOlustur } from '../../frontend/js/hesaplama/fabrikalar/tavanFabrikasi.js';
import { ornekKuralSetiJson } from './yardimcilar/ornekKuralSeti.js';

// Ek-2 md. 1 (s. 17): "Aynı yayın farklı faaliyetler kapsamında yayımlanmış ise belirtilir ve yalnızca bir
// faaliyet puanlamaya tabi tutulur." Tablo 2, G (s. 15): "Adayın bir eserine aynı yayında birden fazla yapılan
// atıf tek atıf olarak sayılır."

const aday = Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01' });
const baglam = { aday, toplamEsik: 650, referansTarihi: new Date('2027-04-01') };
let sayac = 0;
function pf(kod, puan, ek = {}) {
  return new PuanliFaaliyet(Faaliyet.olustur({ id: `m${++sayac}`, kod, ...ek }), puan);
}

describe('eser kimliği normalleştirme', () => {
  test('başlık: küçük harf, Türkçe karakter katlama, noktalama ve boşluk sadeleştirme', () => {
    expect(baslikNormalle('  Çok  Katmanlı Ağlarda İŞLEM—Yükü: Bir İnceleme! ')).toBe('cok katmanli aglarda islem yuku bir inceleme');
    expect(baslikNormalle('ÖĞRENCİ ŞÜPHESİ')).toBe(baslikNormalle('öğrenci şüphesi'));
    expect(baslikNormalle('Işık ve ısı')).toBe('isik ve isi');
    expect(baslikNormalle('Café résumé')).toBe('cafe resume');
    expect(baslikNormalle('')).toBe('');
    expect(baslikNormalle(undefined)).toBe('');
    expect(baslikNormalle('?!.')).toBe('');
  });

  test('kimlik: DOI ön ekleri, büyük/küçük harf, boşluk ve tireler sadeleşir', () => {
    expect(kimlikNormalle('https://doi.org/10.1000/ABC-12')).toBe(kimlikNormalle('doi:10.1000/abc-12'));
    expect(kimlikNormalle(' 10.1000/abc-12 ')).toBe('10.1000/abc12');
    expect(kimlikNormalle('ISBN 978-605-1234-56-7')).toBe(kimlikNormalle('9786051234567'));
    expect(kimlikNormalle('')).toBe('');
    expect(kimlikNormalle(null)).toBe('');
  });
});

describe('MukerrerEserKurali', () => {
  const kural = () => new MukerrerEserKurali({ kapsam: new Filtre({ kategoriler: ['A', 'B', 'C'] }), aciklama: 'Aynı eser' });

  test('aynı başlıklı iki kayıttan yalnız yüksek puanlısı kalır, diğeri gerekçesiyle elenir', () => {
    const a = pf('A-2a', 30, { baslik: 'Derin Öğrenme ile Tahmin' });
    const b = pf('A-1a', 60, { baslik: 'derin ogrenme ile tahmin.' });
    const liste = [a, b];
    const elenenler = kural().uygula(liste, baglam);
    expect(liste).toEqual([b]);
    expect(elenenler).toHaveLength(1);
    expect(elenenler[0]).toMatchObject({ faaliyetId: a.id, tur: 'MUKERRER_ESER', ilgiliId: b.id });
    expect(elenenler[0].mesaj).toContain('“derin ogrenme ile tahmin.” (A-1a)');
    expect(elenenler[0].mesaj).toContain('A-1a');
    expect(elenenler[0].mesaj).toContain('yalnızca bir kez puanlanır');
  });

  test('eşit puanda giriş sırasında önce gelen kalır (deterministik); sonraki "daha önce eklenmiş" diye işaretlenir', () => {
    const a = pf('A-1a', 60, { baslik: 'Aynı' });
    const b = pf('A-1a', 60, { baslik: 'AYNI' });
    const liste = [a, b];
    const [e] = kural().uygula(liste, baglam);
    expect(liste).toEqual([a]);
    expect(e.faaliyetId).toBe(b.id);
    expect(e.mesaj).toMatch(/^Bu eser daha önce eklenmiş: /);
  });

  test('bildiri ve makale aynı başlıkla girilirse yalnız biri puanlanır (Tablo 2, B: bildiri → makale)', () => {
    const bildiri = pf('B-1', 13, { baslik: 'Akıllı şebekeler' });
    const makale = pf('A-1b', 40, { baslik: 'Akıllı Şebekeler' });
    const liste = [bildiri, makale];
    const [e] = kural().uygula(liste, baglam);
    expect(liste).toEqual([makale]);
    expect(e.faaliyetId).toBe(bildiri.id);
    expect(e.mesaj).toMatch(/^Bu eser başka bir kayıtta daha yüksek puanla eklenmiş: /);
  });

  test('aynı eser kimliği (DOI) farklı başlıkla girilse de mükerrer sayılır', () => {
    const a = pf('A-1a', 60, { baslik: 'Birinci ad', eserKimligi: 'https://doi.org/10.1/X' });
    const b = pf('A-2a', 30, { baslik: 'İkinci ad', eserKimligi: '10.1/x' });
    const liste = [a, b];
    expect(kural().uygula(liste, baglam).map((e) => e.faaliyetId)).toEqual([b.id]);
  });

  test('uygulanmaz: başlıklar farklıysa ya da farklı eser kimlikleri beyan edilmişse iki kayıt da kalır', () => {
    const a = pf('A-1f', 25, { baslik: 'Editöre mektup', eserKimligi: '10.1/a' });
    const b = pf('A-1f', 25, { baslik: 'Editöre Mektup', eserKimligi: '10.1/b' });
    const c = pf('A-1a', 60, { baslik: 'Başka bir çalışma' });
    const liste = [a, b, c];
    expect(kural().uygula(liste, baglam)).toEqual([]);
    expect(liste).toEqual([a, b, c]);
  });

  test('uygulanmaz: yeni baskı ilk baskıdan ayrı eserdir (Tablo 2, C: genişletilmiş yeni baskı)', () => {
    const ilk = pf('C-1', 60, { baslik: 'Sayısal Yöntemler' });
    const yeni = pf('C-1', 30, { baslik: 'Sayısal Yöntemler', ozellikler: { yeniBaski: true } });
    const liste = [ilk, yeni];
    expect(kural().uygula(liste, baglam)).toEqual([]);
  });

  test('uygulanmaz: kapsam dışı türler (ör. atıf, ders) ve boş başlık eşleştirilmez', () => {
    const g1 = pf('G-1', 3, { baslik: 'Atıflar' });
    const g2 = pf('G-1', 3, { baslik: 'Atıflar' });
    const bos1 = pf('A-1a', 60, { baslik: '' });
    const bos2 = pf('A-1a', 60, { baslik: '...' });
    const liste = [g1, g2, bos1, bos2];
    expect(kural().uygula(liste, baglam)).toEqual([]);
    expect(liste).toHaveLength(4);
  });

  test('üç kayıtlı grupta yalnız en yüksek kalır; zincirleme eşleşme (başlık + kimlik) tek grup olur', () => {
    const a = pf('B-1', 13, { baslik: 'X çalışması', eserKimligi: '' });
    const b = pf('A-2a', 30, { baslik: 'x calismasi', eserKimligi: '10.5/q' });
    const c = pf('A-1a', 60, { baslik: 'Dergi sürümü', eserKimligi: '10.5/Q' });
    const liste = [a, b, c];
    const elenenler = kural().uygula(liste, baglam);
    expect(liste).toEqual([c]);
    expect(elenenler.map((e) => [e.faaliyetId, e.ilgiliId])).toEqual([[a.id, c.id], [b.id, c.id]]);
  });

  test('tavanOlustur MUKERRER_ESER tipini tanır ve eleyen kural olarak işaretler', () => {
    const t = tavanOlustur({ tip: 'MUKERRER_ESER', kapsam: { kategoriler: ['A'] }, parametreler: {}, aciklama: 'x' });
    expect(t).toBeInstanceOf(MukerrerEserKurali);
    expect(t.eler).toBe(true);
  });
});

describe('MukerrerAtifKurali', () => {
  const kural = () => new MukerrerAtifKurali({ kapsam: new Filtre({ kategoriler: ['G'] }), aciklama: 'Aynı yayında birden çok atıf tek sayılır' });

  test('atıf yapan yayın beyan edilmiş kayıtta miktar 1 atıfa indirilir (aynı yayındaki çok atıf tek sayılır)', () => {
    const g = pf('G-1', 9, { baslik: 'Makalem', miktar: 3, ozellikler: { atifYapanYayin: 'Citing Paper' } });
    const liste = [g];
    expect(kural().uygula(liste, baglam)).toEqual([]);
    expect(g.puan).toBe(3);
    expect(g.notlar).toEqual(['Aynı yayında birden çok atıf tek sayılır: 9 → 3']);
  });

  test('aynı eserime aynı yayından gelen atıf birden çok kayıtta girilirse yalnız biri sayılır (yüksek puanlı)', () => {
    const g2 = pf('G-2', 2, { baslik: 'Makalem', ozellikler: { atifYapanYayin: 'Citing  Paper' } });
    const g1 = pf('G-1', 3, { baslik: 'MAKALEM', ozellikler: { atifYapanYayin: 'citing paper' } });
    const liste = [g2, g1];
    const [e] = kural().uygula(liste, baglam);
    expect(liste).toEqual([g1]);
    expect(e).toMatchObject({ faaliyetId: g2.id, tur: 'MUKERRER_ATIF', ilgiliId: g1.id });
    expect(e.mesaj).toContain('Citing  Paper');
    expect(e.mesaj).toContain('tek atıf');
  });

  test('uygulanmaz: aynı yayın farklı eserlerime atıf yaptıysa ikisi de sayılır', () => {
    const a = pf('G-1', 3, { baslik: 'Makalem A', ozellikler: { atifYapanYayin: 'Citing' } });
    const b = pf('G-1', 3, { baslik: 'Makalem B', ozellikler: { atifYapanYayin: 'Citing' } });
    const liste = [a, b];
    expect(kural().uygula(liste, baglam)).toEqual([]);
    expect(liste).toHaveLength(2);
  });

  test('uygulanmaz: atıf yapan yayın girilmemiş toplu kayıtlar (miktar = atıf yapan yayın sayısı) olduğu gibi kalır', () => {
    const a = pf('G-1', 36, { baslik: 'SCI atıfları', miktar: 12 });
    const b = pf('G-1', 36, { baslik: 'SCI atıfları', miktar: 12 });
    const liste = [a, b];
    expect(kural().uygula(liste, baglam)).toEqual([]);
    expect([a.puan, b.puan]).toEqual([36, 36]);
  });

  test('tavanOlustur MUKERRER_ATIF tipini tanır', () => {
    const t = tavanOlustur({ tip: 'MUKERRER_ATIF', kapsam: { kategoriler: ['G'] }, parametreler: {}, aciklama: 'x' });
    expect(t).toBeInstanceOf(MukerrerAtifKurali);
    expect(t.eler).toBe(true);
  });
});

describe('HesaplamaMotoru: eleyen kurallar', () => {
  function ks(tavanlar) {
    const json = ornekKuralSetiJson();
    json.tavanlar = tavanlar;
    json.kosullar = [{
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: 'x', sira: 1, tip: 'MIN_ADET',
      aciklama: 'A sayısı', tuketir: false, referansToplam: false, mesajSablonu: null,
      parametreler: { kodlar: ['A-1a'], adet: 2 },
    }];
    return KuralSeti.jsondanOlustur(json);
  }
  const adayV = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01' };
  const ESER = { tip: 'MUKERRER_ESER', kapsam: { kategoriler: ['A', 'E', 'F'] }, parametreler: {}, kadro: null, aciklama: 'Aynı eser' };
  const ATIF = { tip: 'MUKERRER_ATIF', kapsam: { kategoriler: ['G'] }, parametreler: {}, kadro: null, aciklama: 'Tek atıf' };
  const ORAN = { tip: 'ORANSAL', kapsam: { kategoriler: ['G'] }, parametreler: { oran: 0.2 }, kadro: null, aciklama: 'G tavanı' };

  test('mükerrer kayıt puanlanmaz, havuza girmez (adet koşulunda sayılmaz) ve uyarılarda gerekçesiyle görünür', () => {
    const r = new HesaplamaMotoru(ks([ESER])).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', baslik: 'Aynı makale' },
      { id: 'b', kod: 'A-1a', secenek: 'Q1', baslik: 'aynı makale' },
    ], adayV).toJSON();
    expect(r.faaliyetler.map((f) => f.id)).toEqual(['a']);
    expect(r.genelToplam).toBe(90);
    expect(r.kosulSonuclari[0]).toMatchObject({ mevcut: 1, saglandi: false });
    expect(r.uyarilar).toEqual([expect.objectContaining({ faaliyetId: 'b', tur: 'MUKERRER_ESER', ilgiliId: 'a' })]);
  });

  test('uygulanmaz: kural setinde MUKERRER_ESER yoksa aynı başlıklı kayıtlar ayrı puanlanır', () => {
    const r = new HesaplamaMotoru(ks([])).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', baslik: 'Aynı makale' },
      { id: 'b', kod: 'A-1a', secenek: 'Q1', baslik: 'Aynı makale' },
    ], adayV).toJSON();
    expect(r.genelToplam).toBe(180);
    expect(r.uyarilar).toEqual([]);
  });

  test('eleyen kurallar sıradan bağımsız olarak kırpan tavanlardan önce uygulanır (G oransal tavanı mükerrersiz toplamla)', () => {
    const veriler = [
      { id: 'g1', kod: 'G-1', baslik: 'Eser', miktar: 1, ozellikler: { atifYapanYayin: 'Y' } },
      { id: 'g2', kod: 'G-1', baslik: 'Eser', miktar: 1, ozellikler: { atifYapanYayin: 'y' } },
    ];
    const r = new HesaplamaMotoru(ks([ORAN, ATIF])).calistir(veriler, adayV).toJSON();
    expect(r.faaliyetler.map((f) => [f.id, f.puan])).toEqual([['g1', 3]]);
    expect(r.uyarilar.map((u) => u.faaliyetId)).toEqual(['g2']);
  });

  test('kadroya özgü eleyen kural yalnız o kadroda uygulanır', () => {
    const r = new HesaplamaMotoru(ks([{ ...ESER, kadro: 'PROFESOR' }])).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', baslik: 'Aynı' },
      { id: 'b', kod: 'A-1a', secenek: 'Q1', baslik: 'Aynı' },
    ], adayV).toJSON();
    expect(r.uyarilar).toEqual([]);
  });
});
