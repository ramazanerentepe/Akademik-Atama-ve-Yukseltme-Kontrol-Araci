// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Eksik koşulda sonraki adım kilidi ve beyan ayrıntılarının formdaki davranışı.
import { describe, expect, it } from 'vitest';
import { raporHesapla } from '../../frontend/js/hesap/hesap.js';
import { KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { ADIMLAR, baslat, ulasilabilirSonAdim } from '../../frontend/js/sayfalar/hesapla.js';
import { formAlanlari } from '../../frontend/js/hesap/formAlanlari.js';
import {
  alan, alanVarMi, fetchKur, kayitOku, kayitYaz, kuralSeti, ornekKayit, sayfaYukle, TAM_BEYANLAR, turBul, yaz,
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

describe('adım kilidi', () => {
  it('2. adım: sağlanmayan beyan koşulları adlarıyla yazılır, hepsi sağlanınca İleri açılır', async () => {
    await ac(docent({ ...TAM_BEYANLAR, DIL_PUANI: 60, DERS_VEYA_TEZ: false }));
    ileri().click();
    expect(ileri().disabled).toBe(true);
    expect(neden()).toBe('Sağlanması gereken koşullar: Ders verme ya da tez yönetimi (Madde 11f), Yabancı dil sınavı (Madde 11i)');
    yaz(alan('YDS puanı'), '65');
    alan('Ders verme ya da tez yönetimi').click();
    expect(neden()).toBe('');
    ileri().click();
    expect(etkinAdim()).toBe('Faaliyetler');
  });

  it('3. adım: eksik koşul varken Sonuç kilitlidir; canlı özet nedeni gösterir', async () => {
    await ac(docent(TAM_BEYANLAR, [{ id: 'a', kod: 'A-1a', baslik: 'Üç yazarlı', secenek: 'Q1', yazarSayisi: 3, yazarSirasi: 1, baslicaEser: true, tarih: '2020-01-01' }]));
    ileri().click();
    ileri().click();
    expect(ileri().disabled).toBe(true);
    expect(neden()).toMatch(/^Sağlanması gereken koşullar: Madde 11a, /);
    expect(document.querySelector('section[aria-label="Canlı özet"]').textContent).toContain('Üç yazarlı (A-1a): tek yazarlı değil');
    ileri().click();
    expect(etkinAdim()).toBe('Faaliyetler');
  });

  it('bütün koşullar sağlanınca Sonuç açılır', async () => {
    await ac(ornekKayit('01-docent-muhendislik-tam'));
    for (let i = 0; i < 3; i++) ileri().click();
    expect(etkinAdim()).toBe('Sonuç');
  });
});

describe('örnek dosyaların ulaştığı son adım (ornekler/README.md)', () => {
  const ks = KuralSeti.jsondanOlustur(kuralSeti);
  it.each([
    ['01-docent-muhendislik-tam', 'Sonuç'],
    ['02-docent-sosyal-toefl', 'Sonuç'],
    ['03-profesor-muhendislik-tam', 'Sonuç'],
    ['04-profesor-docentlik-sonrasi-eser-eksik', 'Faaliyetler'],
    ['05-dr-ogretim-uyesi-tam', 'Sonuç'],
    ['06-dr-ogretim-uyesi-doktora-tezi-eksik', 'Faaliyetler'],
    ['07-ikinci-adimda-kilitli', 'Tarihler ve beyanlar'],
    ['08-yeniden-atama', 'Sonuç'],
    ['09-tavanlar-ve-mukerrer-kayitlar', 'Sonuç'],
    ['10-eski-surum-ve-gecersiz-kod', 'Faaliyetler'],
  ])('%s → %s', (ad, adim) => {
    const kayit = ornekKayit(ad);
    expect(ADIMLAR[ulasilabilirSonAdim(kayit.aday, raporHesapla(ks, kayit).rapor, kayit.faaliyetler, kuralSeti.faaliyetTurleri)]).toBe(adim);
  });
});

describe('Madde 7 ayrıntıları', () => {
  const adim2 = async (beyanlar) => {
    await ac(docent({ ...TAM_BEYANLAR, ARGE_PROJESI: false, ...beyanlar }));
    ileri().click();
  };

  it('post-doktora 6 aydan azsa uyarır ve kilitler; üniversite türü ve adı istenir', async () => {
    await adim2({ POSTDOK_AY: null });
    yaz(alan('Post-doktora süresi'), '4');
    expect(grup().textContent).toContain('En az 6 ay olmalıdır; 4 ay ile devam edilemez');
    expect(ileri().disabled).toBe(true);
    yaz(alan('Post-doktora süresi'), '6');
    expect(grup().textContent).toContain('Üniversite adı girilmedi');
    expect(ileri().disabled).toBe(true);
    expect([...alan('Üniversite türü').options].map((o) => o.textContent)).toEqual([
      'Seçin', 'Araştırma üniversitesi', 'Teknik üniversite', 'Yurt dışında üniversite',
    ]);
    yaz(alan('Üniversite türü'), 'teknik');
    yaz(alan('Üniversite adı'), 'Örnek Teknik Üniversitesi');
    expect(ileri().disabled).toBe(false);
  });

  it('projede bitiş tarihi yalnız tamamlanınca açılır; danışman rolü kilitler', async () => {
    await adim2({ ARGE_PROJESI: true });
    expect(alanVarMi('Proje bitiş tarihi')).toBe(false);
    yaz(alan('Proje durumu'), 'tamamlandi');
    expect(alanVarMi('Proje bitiş tarihi')).toBe(true);
    yaz(alan('Proje bitiş tarihi'), '2026-01-01');
    expect(ileri().disabled).toBe(false);
    yaz(alan('Projedeki rolünüz'), 'danisman');
    expect(grup().textContent).toContain('rolünüz yürütücü ya da araştırmacı olmalı');
    expect(ileri().disabled).toBe(true);
  });

  it('beyan işaretlenince zorunlu açıklama açılır; yazılana kadar kilitler', async () => {
    await adim2({ ARGE_PROJESI: true, DERS_VEYA_TEZ: false, DERS_VEYA_TEZ_ACIKLAMA: undefined });
    expect(alanVarMi('Açıklama')).toBe(false);
    alan('Ders verme ya da tez yönetimi').click();
    expect(alan('Açıklama').required).toBe(true);
    expect(neden()).toBe('Sağlanması gereken koşullar: Ders verme ya da tez yönetimi (Madde 11f)');
    yaz(alan('Açıklama'), '   ');
    expect(ileri().disabled).toBe(true);
    yaz(alan('Açıklama'), 'Lisans dersleri');
    expect(kayitOku().aday.beyanlar.DERS_VEYA_TEZ_ACIKLAMA).toBe('Lisans dersleri');
    expect(ileri().disabled).toBe(false);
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
    expect(ileri().disabled).toBe(true);
    yaz(alan('Yayın tarihi'), '2023-05-01');
    expect(ileri().disabled).toBe(false);
  });

  it('doçentlik sonrası süre girilince açıklama açılır ve zorunludur', async () => {
    await ac({ surum: 1, aday: { kadro: 'PROFESOR', temelAlan: 'MUH', doktoraTarihi: '2010-01-01', docentlikTarihi: '2016-01-01', beyanlar: { ...TAM_BEYANLAR, LISANSUSTU_TEZ_YONETIMI: true, LISANSUSTU_TEZ_YONETIMI_ACIKLAMA: 'İki tez' } }, faaliyetler: [] });
    ileri().click();
    expect(alanVarMi(/^Doçentlik sonrası/)).toBe(true);
    yaz(alan('Doçentlik sonrası çalışma süresi'), '8');
    expect(neden()).toBe('Sağlanması gereken koşullar: Doçentlik sonrası çalışma süresi (Madde 13h)');
    const kutu = alan('Doçentlik sonrası çalışma süresi').closest('.alan');
    yaz(alan('Açıklama', kutu), '2016’dan beri aynı bölümde');
    expect(ileri().disabled).toBe(false);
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
