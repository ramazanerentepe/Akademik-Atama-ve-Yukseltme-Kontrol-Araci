// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Beyana dayalı kurallar için form alanları, mükerrer satır işaretleme, sonuç raporu ve kayıt normalleştirme.
import { describe, expect, it } from 'vitest';
import { formAlanlari } from '../../frontend/js/hesap/formAlanlari.js';
import { faaliyetTablosu } from '../../frontend/js/bilesenler/faaliyetTablosu.js';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { durumDogrula } from '../../frontend/js/kayit.js';
import { sonucAdimi } from '../../frontend/js/sayfalar/hesap/sonuc.js';
import { baslat } from '../../frontend/js/sayfalar/hesapla.js';
import {
  acikPencere, alan, alanVarMi, dugme, dugmeVarMi, erisilebilirAciklama, fetchKur, isaretle, kayitYaz,
  kuralSeti as kuralSetiJson, sayfaYukle, turBul, yaz,
} from './yardimcilar/ortam.js';

const BELGE_NOTU = /belge kontrolü yapılmaz/;
const alanlar = (kod, kadro = 'DOCENT', temelAlan = 'MUH') => formAlanlari(turBul(kod), kuralSetiJson, kadro, temelAlan);
const bul = (kod, ad, kadro, temelAlan) => alanlar(kod, kadro, temelAlan).find((a) => a.ad === ad);

describe('formAlanlari: beyan alanları', () => {
  it('eser kimliği (DOI / ISBN) isteğe bağlı alanı mükerrer eser kuralının kapsadığı türlerde, başlıktan hemen sonra gelir', () => {
    for (const kod of ['A-1a', 'B-1', 'C-2', 'D-1', 'E-1', 'F-1', 'M-1']) {
      const adlar = alanlar(kod).map((a) => a.ad);
      expect(adlar.indexOf('eserKimligi'), kod).toBe(adlar.indexOf('baslik') + 1);
    }
    const kimlik = bul('A-1a', 'eserKimligi');
    expect(kimlik).toMatchObject({ tip: 'metin', zorunlu: false });
    expect(kimlik.etiket).toMatch(/DOI \/ ISBN/);
    expect(kimlik.yardim).toMatch(/Aynı eser iki kez puanlanmaz/);
    expect(kimlik.yardim).toMatch(BELGE_NOTU);
  });

  it('uygulanmaz: atıf, ders, proje ve jüri üyeliği türlerinde eser kimliği alanı yoktur', () => {
    for (const kod of ['G-1', 'H-1', 'K-3', 'M-6', 'L-1']) expect(alanlar(kod).map((a) => a.ad), kod).not.toContain('eserKimligi');
  });

  it('atıf türlerinde miktar "atıf yapan yayın sayısı" olarak sorulur ve isteğe bağlı atıf yapan yayın alanı gelir', () => {
    for (const kod of ['G-1', 'G-2', 'G-3', 'G-4', 'G-5']) {
      const miktar = bul(kod, 'miktar');
      expect(miktar.etiket, kod).toBe('Atıf yapan yayın sayısı');
      expect(miktar.yardim, kod).toMatch(/^Aynı yayındaki birden çok atıf bir sayılır; atıf yapan farklı yayın sayısını girin/);
      const yayin = bul(kod, 'ozellikler.atifYapanYayin');
      expect(yayin, kod).toMatchObject({ tip: 'metin', zorunlu: false });
      expect(yayin.yardim).toMatch(/bir kez sayılır/);
    }
    expect(bul('G-1', 'baslik').yardim).toMatch(/Atıf alan eseriniz/);
  });

  it('uygulanmaz: atıf dışı miktarlı türlerde etiket birimi taşır, atıf yapan yayın alanı yoktur', () => {
    expect(bul('H-1', 'miktar').etiket).toBe('Miktar (yarıyıl)');
    expect(alanlar('H-1').map((a) => a.ad)).not.toContain('ozellikler.atifYapanYayin');
  });

  it('C-2 dizin beyanı: seçenek alanı "(BKCI, Scopus)" isteyen koşulları anlatan yardım taşır', () => {
    const secenek = bul('C-2', 'secenek');
    expect(secenek.etiket).toBe('Dizin');
    expect(secenek.yardim).toMatch(/BKCI, Scopus/);
    expect(secenek.yardim).toMatch(BELGE_NOTU);
    // Süzgeci olmayan türde seçenek etiketi ve yardımı değişmez.
    expect(bul('A-1a', 'secenek').etiket).toBe('Seçenek');
    expect(bul('A-1a', 'secenek').yardim).toBeUndefined();
  });

  it('patent: başlıca eser kutusu ve "tek isimli" onayı gelir, onay başlıca eser işaretlenince görünür', () => {
    const adlar = alanlar('L-1', 'DR_OGR_UYESI', 'MUH').map((a) => a.ad);
    expect(adlar).toEqual(expect.arrayContaining(['baslicaEser', 'ozellikler.tekIsimli']));
    const tek = bul('L-1', 'ozellikler.tekIsimli', 'DR_OGR_UYESI', 'MUH');
    expect(tek.etiket).toMatch(/Tek isimli patent/);
    expect(tek.kosul({ baslicaEser: true })).toBe(true);
    expect(tek.kosul({ baslicaEser: false })).toBe(false);
    expect(bul('L-1', 'baslicaEser', 'PROFESOR', 'MIM_SOS_SAG').yardim).toMatch(BELGE_NOTU);
  });

  it('ilk yazar: Mimarlık / Sosyal / Sağlıkta yazar sırası alanı başlıca eser şartını anlatır, Mühendislikte anlatmaz', () => {
    expect(bul('A-1a', 'yazarSirasi', 'DOCENT', 'MIM_SOS_SAG').yardim).toMatch(/İlk sıradaki yazarsanız \(1\)/);
    expect(bul('A-1a', 'yazarSirasi', 'DOCENT', 'MUH').yardim).toBeUndefined();
  });
});

describe('faaliyet tablosu: mükerrer satırlar', () => {
  const kuralSeti = KuralSeti.jsondanOlustur(kuralSetiJson);
  const aday = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' };
  const faaliyetler = [
    { id: 'a', kod: 'A-1a', secenek: 'Q1', baslik: 'Derin Öğrenme', tarih: '2022-01-01' },
    { id: 'b', kod: 'A-1a', secenek: 'Q1', baslik: 'derin öğrenme.', tarih: '2022-01-01' },
    { id: 'c', kod: 'A-1b', baslik: 'Başka', tarih: '2022-01-01' },
  ];
  const rapor = new HesaplamaMotoru(kuralSeti).calistir(faaliyetler, aday).toJSON();

  it('uygulanır: ikinci kayıt "Bu eser daha önce eklenmiş" ile işaretlenir ve 0 puan gösterir', () => {
    const kok = faaliyetTablosu({ faaliyetler, rapor, kategoriler: kuralSetiJson.kategoriler, turler: kuralSetiJson.faaliyetTurleri, onDuzenle: () => {}, onSil: () => {} });
    const satir = (id) => kok.querySelector(`tr[data-id="${id}"]`);
    expect(satir('b').classList.contains('faaliyet-tablosu__satir--mukerrer')).toBe(true);
    expect(satir('b').querySelector('.faaliyet-puani').textContent).toBe('0');
    expect(satir('b').querySelector('.cip--uyari').textContent).toMatch(/^Bu eser daha önce eklenmiş: “Derin Öğrenme” \(A-1a\)/);
  });

  it('uygulanmaz: ilk kayıt ve farklı başlıklı kayıt işaretlenmez, puanları görünür', () => {
    const kok = faaliyetTablosu({ faaliyetler, rapor, kategoriler: kuralSetiJson.kategoriler, turler: kuralSetiJson.faaliyetTurleri, onDuzenle: () => {}, onSil: () => {} });
    for (const id of ['a', 'c']) {
      const s = kok.querySelector(`tr[data-id="${id}"]`);
      expect(s.classList.contains('faaliyet-tablosu__satir--mukerrer'), id).toBe(false);
      expect(s.querySelector('.cip--uyari'), id).toBeNull();
    }
    expect(kok.querySelector('tr[data-id="a"] .faaliyet-puani').textContent).toBe('60');
  });

  it('sonuç raporunda mükerrer kayıt "Hesaba katılmayan faaliyetler" altında, faaliyet tablosunda 0 puanla görünür', () => {
    const gorunum = sonucAdimi({ veri: kuralSetiJson, durum: { aday, faaliyetler }, rapor, hata: null, jsonIndir: () => {} });
    document.body.append(gorunum.kok);
    const uyarilar = document.querySelector('[role="region"][aria-label="Uyarılar"]');
    expect(uyarilar.textContent).toContain('Hesaba katılmayan faaliyetler');
    expect(uyarilar.textContent).toContain('derin öğrenme. (A-1a): Bu eser daha önce eklenmiş');
    const satirlar = [...document.querySelectorAll('table[aria-label="Rapordaki faaliyetler"] tbody tr')];
    const b = satirlar.find((tr) => tr.textContent.includes('derin öğrenme.'));
    expect(b.lastElementChild.textContent).toBe('0');
  });
});

describe('kayıt normalleştirme: yeni alanlar', () => {
  const kayit = (f) => ({ surum: 1, kuralSetiGuncellenme: null, aday: {}, faaliyetler: [{ id: 'x', kod: 'A-1a', ...f }] });

  it('eser kimliği ve atıf yapan yayın metin olarak korunur, tek isimli beyanı mantıksal değer olur', () => {
    const f = durumDogrula(kayit({ eserKimligi: '10.1/x', ozellikler: { atifYapanYayin: 'Y', tekIsimli: true } })).faaliyetler[0];
    expect(f.eserKimligi).toBe('10.1/x');
    expect(f.ozellikler).toEqual({ atifYapanYayin: 'Y', tekIsimli: true });
  });

  it('bozuk değerler atılır ya da false olur; kayıt reddedilmez', () => {
    const f = durumDogrula(kayit({ eserKimligi: 5, ozellikler: { atifYapanYayin: { a: 1 }, tekIsimli: 'evet' } })).faaliyetler[0];
    expect('eserKimligi' in f).toBe(false);
    expect(f.ozellikler).toEqual({ tekIsimli: false });
  });

  it('eski kayıt (yeni alanlar yok) olduğu gibi kalır', () => {
    const eski = kayit({ baslik: 'b', secenek: 'Q1', tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {} });
    expect(durumDogrula(eski).faaliyetler[0]).toEqual(eski.faaliyetler[0]);
  });
});

describe('faaliyet adımı: beyan alanlarıyla kayıt', () => {
  async function adimaGel(aday) {
    kayitYaz({ surum: 1, kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi, aday, faaliyetler: [] });
    fetchKur();
    sayfaYukle('hesapla');
    await baslat({ depoSecenekleri: { tekrar: 0 } }).hazir;
    document.getElementById('ileri').click();
    document.getElementById('ileri').click();
  }
  function turSec(kategoriKodu, kod) {
    const tur = new RegExp(`^${kod}\\b`);
    if (!dugmeVarMi(tur)) dugme(new RegExp(`^${kategoriKodu} —`)).click();
    dugme(tur).click();
  }

  it('aynı başlıklı iki makale eklenince ikincisi tabloda işaretli ve puansızdır', async () => {
    await adimaGel({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', beyanlar: {} });
    for (const baslik of ['Aynı Başlık', 'aynı başlık']) {
      turSec('A', 'A-1a');
      yaz(alan('Başlık'), baslik);
      yaz(alan('Seçenek'), 'Q1');
      dugme('Kaydet').click();
    }
    const satirlar = [...document.querySelectorAll('table[aria-label="Eklenen faaliyetler"] tbody tr[data-id]')];
    expect(satirlar).toHaveLength(2);
    expect(satirlar[1].classList.contains('faaliyet-tablosu__satir--mukerrer')).toBe(true);
    expect(satirlar[1].querySelector('.faaliyet-puani').textContent).toBe('0');
    expect(satirlar[0].querySelector('.faaliyet-puani').textContent).toBe('60');
  });

  it('atıf formunda yeni etiket ve yardım metni görünür; tek isimli patent onayının yardımı formda gösterilir', async () => {
    await adimaGel({ kadro: 'DR_OGR_UYESI', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', beyanlar: {} });
    turSec('G', 'G-1');
    expect(erisilebilirAciklama(alan('Atıf yapan yayın sayısı'))).toMatch(/Aynı yayındaki birden çok atıf bir sayılır/);
    expect(alanVarMi(/Atıf yapan yayın \(isteğe bağlı\)/)).toBe(true);
    dugme('Vazgeç', acikPencere()).click();
    turSec('L', 'L-1');
    expect(alanVarMi(/Tek isimli patent/)).toBe(false);
    isaretle(alan('Başlıca eser olarak kullan'));
    expect(alanVarMi(/Tek isimli patent/)).toBe(true);
    expect(acikPencere().textContent).toMatch(BELGE_NOTU);
  });
});
