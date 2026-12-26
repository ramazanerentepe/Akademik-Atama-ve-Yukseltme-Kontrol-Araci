// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Eksik ilerleme (soru penceresi, üstteki eksik uyarısı) ve beyan ayrıntılarının formdaki davranışı.
import { describe, expect, it } from 'vitest';
import { raporHesapla } from '../../frontend/js/hesap/hesap.js';
import { KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { ADIMLAR, baslat, ulasilabilirSonAdim } from '../../frontend/js/sayfalar/hesapla.js';
import { formAlanlari } from '../../frontend/js/hesap/formAlanlari.js';
import {
  acikPencere, alan, alanVarMi, dugme, erisilebilirAd, fetchKur, kayitOku, kayitYaz, kuralSeti, ornekKayit, sayfaYukle, TAM_BEYANLAR, turBul, yaz,
} from './yardimcilar/ortam.js';

const ileri = () => document.getElementById('ileri');
const neden = () => document.getElementById('ileri-nedeni').textContent;
const etkinAdim = () => document.querySelector('#adim-gostergesi [aria-current="step"]').textContent.replace(/^\d/, '');
const grup = () => [...document.querySelectorAll('fieldset')].find((g) => /^Madde 7/.test(g.textContent));

async function ac(kayit) {
  kayitYaz({ ...kayit, kuralSetiGuncellenme: kuralSeti.guncellenmeTarihi });
  fetchKur();
  sayfaYukle('hesapla');
  await baslat({ depoSecenekleri: { tekrar: 0 } }).hazir;
}
const docent = (beyanlar, faaliyetler = []) => ({
  surum: 1, aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', beyanlar }, faaliyetler,
});

const uyari = () => document.getElementById('eksik-uyarisi');
const uyariDugmesi = () => uyari().querySelector('.eksik-uyarisi__dugme');
const kutular = () => [...uyari().querySelectorAll('.eksik-kutusu')].filter((k) => !k.closest('[hidden]'));
const eksikDevam = () => dugme('Eksik olarak devam et', acikPencere()).click();
const EKSIK_BEYAN = { ...TAM_BEYANLAR, DIL_PUANI: 60, DERS_VEYA_TEZ: false };

describe('eksik ilerleme', () => {
  it('eksik varken ilk ilerlemede sorar; "Dön ve tamamla" adımda bırakır', async () => {
    await ac(docent(EKSIK_BEYAN));
    ileri().click();
    expect(neden()).toBe('Eksik: Ders verme ya da tez yönetimi (Madde 11f), Yabancı dil sınavı (Madde 11i)');
    expect(ileri().disabled).toBe(false);
    ileri().click();
    const pencere = acikPencere();
    expect(erisilebilirAd(pencere)).toBe('Eksik bilgileriniz var');
    expect(pencere.textContent).toContain('sonuç olumsuz olacak');
    expect([...pencere.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Ders verme ya da tez yönetimi (Madde 11f)', 'Yabancı dil sınavı (Madde 11i)']);
    dugme('Dön ve tamamla', pencere).click();
    expect(acikPencere()).toBeNull();
    expect(etkinAdim()).toBe('Tarihler ve beyanlar');
    expect(uyari().hidden).toBe(true);
  });

  it('onaylanınca ilerler; uyarı yalnız geçilen adımların eksiklerini kutularda yeri ve nedeniyle listeler', async () => {
    await ac(docent(EKSIK_BEYAN));
    ileri().click();
    ileri().click();
    eksikDevam();
    expect(etkinAdim()).toBe('Faaliyetler');
    expect(uyariDugmesi().textContent).toBe('2 eksik var, sonuç olumsuz olacakEksikleri göster');
    expect(kutular()).toHaveLength(0);
    uyariDugmesi().click();
    expect(uyariDugmesi().getAttribute('aria-expanded')).toBe('true');
    expect(uyari().querySelector('h2').textContent).toBe('2. adım: Tarihler ve beyanlar (2)');
    expect(kutular().map((k) => k.querySelector('p').textContent)).toEqual(['Ders verme ya da tez yönetimi (Madde 11f)', 'Yabancı dil sınavı (Madde 11i)']);
    expect(kutular()[0].querySelector('ul').textContent).toContain('gerekli beyan yapılmamış');
    expect(kutular()[1].querySelector('li').textContent).toBe('Bu koşul için gerekli puan 65, mevcut puanınız 60.');
    expect(kutular()[1].querySelector('ul').textContent).toContain('YDS puanınız 60 puan olarak sayılıyor');
  });

  it('"Yerine git" adıma döner ve alana odaklanır; tamamlanınca uyarı güncellenir, aynı adımda yeniden sorulmaz', async () => {
    await ac(docent(EKSIK_BEYAN));
    ileri().click();
    ileri().click();
    eksikDevam();
    uyariDugmesi().click();
    dugme(/^Yerine git: Yabancı dil/).click();
    expect(etkinAdim()).toBe('Tarihler ve beyanlar');
    expect(document.activeElement.closest('[data-hedef]').dataset.hedef).toBe('beyan-DIL_PUANI');
    yaz(alan('YDS puanı'), '70');
    ileri().click();
    expect(acikPencere()).toBeNull();
    expect(uyariDugmesi().textContent).toContain('1 eksik var');
  });

  it('Sonuç adımında bütün adımların eksikleri toplu ve açık gelir; her adım ilk geçişte bir kez sorar', async () => {
    await ac(docent(EKSIK_BEYAN, [{ id: 'a', kod: 'A-1a', baslik: 'Üç yazarlı', secenek: 'Q1', yazarSayisi: 3, yazarSirasi: 1, baslicaEser: true, tarih: '2020-01-01' }]));
    ileri().click();
    ileri().click();
    eksikDevam();
    ileri().click();
    expect(etkinAdim()).toBe('Faaliyetler');
    eksikDevam();
    expect(etkinAdim()).toBe('Sonuç');
    expect([...uyari().querySelectorAll('h2')].map((h) => h.textContent.replace(/ \(\d+\)$/, ''))).toEqual(['2. adım: Tarihler ve beyanlar', '3. adım: Faaliyetler']);
    const eser = kutular().find((k) => k.textContent.startsWith('Madde 11a'));
    expect(eser.textContent).toContain('Üç yazarlı (A-1a): tek yazarlı değil');
    expect(document.querySelector('.ozet-bandi').textContent).toContain('Eksik koşul var');
    dugme('Yerine git: Madde 11a').click();
    expect(etkinAdim()).toBe('Faaliyetler');
    ileri().click();
    expect(acikPencere()).toBeNull();
    expect(etkinAdim()).toBe('Sonuç');
  });

  it('eksik tarih de listelenir ve koşullar sağlansa bile sonuç olumlu gösterilmez', async () => {
    const kayit = ornekKayit('05-dr-ogretim-uyesi-tam');
    kayit.aday.doktoraTarihi = '';
    await ac(kayit);
    ileri().click();
    ileri().click();
    eksikDevam();
    ileri().click();
    expect(etkinAdim()).toBe('Sonuç');
    expect(kutular().map((k) => k.textContent)).toEqual(['Doktora tarihiTarih girilmediYerine git']);
    expect(document.querySelector('.ozet-bandi').textContent).toContain('Eksik bilgi var');
  });

  it('eksik yoksa sormadan ilerler ve uyarı görünmez', async () => {
    await ac(ornekKayit('01-docent-muhendislik-tam'));
    for (let i = 0; i < 3; i++) ileri().click();
    expect(etkinAdim()).toBe('Sonuç');
    expect(uyari().hidden).toBe(true);
    expect(document.querySelector('.ozet-bandi').textContent).toContain('Tüm koşullar sağlandı');
  });

  it('yeni başvuruda onaylar sıfırlanır', async () => {
    await ac(docent(EKSIK_BEYAN));
    ileri().click();
    ileri().click();
    eksikDevam();
    dugme('Yeni başvuru').click();
    expect(etkinAdim()).toBe('Kadro ve alan');
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    ileri().click();
    expect(acikPencere()).not.toBeNull();
  });
});

describe('örnek dosyaların eksiksiz ulaştığı son adım (ornekler/README.md)', () => {
  const ks = KuralSeti.jsondanOlustur(kuralSeti);
  it.each([
    ['01-docent-muhendislik-tam', 'Sonuç'],
    ['02-docent-sosyal-toefl', 'Sonuç'],
    ['03-profesor-muhendislik-tam', 'Sonuç'],
    ['04-profesor-docentlik-sonrasi-eser-eksik', 'Faaliyetler'],
    ['05-dr-ogretim-uyesi-tam', 'Sonuç'],
    ['06-dr-ogretim-uyesi-doktora-tezi-eksik', 'Faaliyetler'],
    ['07-ikinci-adimda-eksik', 'Tarihler ve beyanlar'],
    ['08-yeniden-atama', 'Sonuç'],
    ['09-tavanlar-ve-mukerrer-kayitlar', 'Sonuç'],
    ['10-eski-surum-ve-gecersiz-kod', 'Faaliyetler'],
    ['11-profesor-sosyal-aciklamali-tam', 'Sonuç'],
    ['12-eksik-ilerleme-toplu-liste', 'Tarihler ve beyanlar'],
  ])('%s → %s', (ad, adim) => {
    const kayit = ornekKayit(ad);
    expect(ADIMLAR[ulasilabilirSonAdim({ ...kayit, rapor: raporHesapla(ks, kayit).rapor, turler: kuralSeti.faaliyetTurleri })]).toBe(adim);
  });
});

describe('Madde 7 ayrıntıları', () => {
  const adim2 = async (beyanlar) => {
    await ac(docent({ ...TAM_BEYANLAR, ARGE_PROJESI: false, ...beyanlar }));
    ileri().click();
  };

  it('post-doktora 6 aydan azsa uyarır ve eksik sayılır; üniversite türü ve adı istenir', async () => {
    await adim2({ POSTDOK_AY: null });
    yaz(alan('Post-doktora süresi'), '4');
    expect(grup().textContent).toContain('En az 6 ay olmalıdır; 4 ay yeterli değil');
    expect(neden()).not.toBe('');
    yaz(alan('Post-doktora süresi'), '6');
    expect(grup().textContent).toContain('Üniversite adı girilmedi');
    expect(neden()).not.toBe('');
    expect([...alan('Üniversite türü').options].map((o) => o.textContent)).toEqual([
      'Seçin', 'Araştırma üniversitesi', 'Teknik üniversite', 'Yurt dışında üniversite',
    ]);
    yaz(alan('Üniversite türü'), 'teknik');
    yaz(alan('Üniversite adı'), 'Örnek Teknik Üniversitesi');
    expect(neden()).toBe('');
  });

  it('projede bitiş tarihi yalnız tamamlanınca açılır; danışman rolü eksik sayılır', async () => {
    await adim2({ ARGE_PROJESI: true });
    expect(alanVarMi('Proje bitiş tarihi')).toBe(false);
    yaz(alan('Proje durumu'), 'tamamlandi');
    expect(alanVarMi('Proje bitiş tarihi')).toBe(true);
    yaz(alan('Proje bitiş tarihi'), '2026-01-01');
    expect(neden()).toBe('');
    yaz(alan('Projedeki rolünüz'), 'danisman');
    expect(grup().textContent).toContain('rolünüz yürütücü ya da araştırmacı olmalı');
    expect(neden()).not.toBe('');
  });

  it('beyan işaretlenince zorunlu açıklama açılır; yazılana kadar eksik sayılır', async () => {
    await adim2({ ARGE_PROJESI: true, DERS_VEYA_TEZ: false, DERS_VEYA_TEZ_ACIKLAMA: undefined });
    expect(alanVarMi('Açıklama')).toBe(false);
    alan('Ders verme ya da tez yönetimi').click();
    expect(alan('Açıklama').required).toBe(true);
    expect(neden()).toBe('Eksik: Ders verme ya da tez yönetimi (Madde 11f)');
    yaz(alan('Açıklama'), '   ');
    expect(neden()).not.toBe('');
    yaz(alan('Açıklama'), 'Lisans dersleri');
    expect(kayitOku().aday.beyanlar.DERS_VEYA_TEZ_ACIKLAMA).toBe('Lisans dersleri');
    expect(neden()).toBe('');
  });

  it('sanayi işbirliğinde kuruluş, yayın adı, yayın tarihi ve açıklama zorunludur', async () => {
    await adim2({ SANAYI_ISBIRLIGI: true });
    const eksikler = () => [...grup().querySelectorAll('.beyan-detay__eksikler')].find((u) => u.closest('.beyan-grubu__deger').hidden === false).textContent;
    expect(eksikler()).toBe('Kuruluş adı girilmediYayın adı girilmediYayın tarihi girilmediAçıklama girilmedi');
    yaz(alan('Kuruluş adı'), 'Örnek Sanayi A.Ş.');
    yaz(alan('Yayın adı'), 'Ortak makale');
    yaz(alan('Yayın tarihi'), '2090-01-01');
    yaz(alan('Açıklama', grup()), 'İkinci yazar kuruluşta mühendis');
    expect(eksikler()).toBe('Yayın tarihi girilmedi');
    expect(neden()).not.toBe('');
    yaz(alan('Yayın tarihi'), '2023-05-01');
    expect(neden()).toBe('');
  });

  it('doçentlik sonrası süre girilince açıklama açılır ve zorunludur', async () => {
    await ac({ surum: 1, aday: { kadro: 'PROFESOR', temelAlan: 'MUH', doktoraTarihi: '2010-01-01', docentlikTarihi: '2016-01-01', beyanlar: { ...TAM_BEYANLAR, LISANSUSTU_TEZ_YONETIMI: true, LISANSUSTU_TEZ_YONETIMI_ACIKLAMA: 'İki tez' } }, faaliyetler: [] });
    ileri().click();
    expect(alanVarMi(/^Doçentlik sonrası/)).toBe(true);
    yaz(alan('Doçentlik sonrası çalışma süresi'), '8');
    expect(neden()).toBe('Eksik: Doçentlik sonrası çalışma süresi (Madde 13h)');
    const kutu = alan('Doçentlik sonrası çalışma süresi').closest('.alan');
    yaz(alan('Açıklama', kutu), '2016’dan beri aynı bölümde');
    expect(neden()).toBe('');
  });
});

describe('tezden üretilen faaliyet alanları', () => {
  it('Dr. öğretim üyesinde 9d türlerinde hangi tez olduğu sorulur; diğer kadroda sorulmaz', () => {
    const tez = (kod, kadro) => formAlanlari(turBul(kod), kuralSeti, kadro, 'MUH').find((a) => a.ad === 'ozellikler.tezTuru');
    expect(tez('D-1', 'DR_OGR_UYESI').zorunlu).toBe(true);
    expect(tez('D-1', 'DR_OGR_UYESI').kosul({ ozellikler: { kendiTezinden: true } })).toBe(true);
    expect(tez('G-1', 'DR_OGR_UYESI')).toBeUndefined();
    expect(tez('D-1', 'DOCENT')).toBeUndefined();
  });
});
