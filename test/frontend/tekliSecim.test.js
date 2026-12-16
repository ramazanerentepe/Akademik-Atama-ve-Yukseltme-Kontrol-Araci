// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Biri yeterli olan beyanların tek seçimi ve faaliyet formunda koşula göre açılan alanlar.
import { describe, expect, it } from 'vitest';
import { beyanAlanlari, seciliBeyan } from '../../frontend/js/hesap/beyanAlanlari.js';
import { faaliyetDogrula, formAlanlari, juriUyeleri } from '../../frontend/js/hesap/formAlanlari.js';
import { durumDogrula } from '../../frontend/js/kayit.js';
import { tarihBeyanAdimi } from '../../frontend/js/sayfalar/hesap/tarihBeyan.js';
import { alan, alanVarMi, kuralSeti, turBul, yaz } from './yardimcilar/ortam.js';

const MADDE_7 = /^Madde 7: birini seçin/;

/** Adım 2'yi kurar; beyanlar reducer gibi `beyanlar` nesnesine işlenir. */
function adimKur(aday, beyanlar = {}) {
  const gonder = (e) => { beyanlar[e.anahtar] = e.deger; };
  const adim = tarihBeyanAdimi({ durum: { aday: { ...aday, beyanlar } }, veri: kuralSeti, gonder });
  document.body.replaceChildren(adim.kok);
  return beyanlar;
}
const grup = (desen) => [...document.querySelectorAll('fieldset')].find((g) => desen.test(g.textContent));
const secili = (kap) => kap.querySelector('input[type="radio"]:checked').closest('label').textContent;
const DOCENT = { kadro: 'DOCENT', temelAlan: 'MUH' };

describe('Madde 7: tek seçim', () => {
  it('seçenekler radyo düğmesidir, başlangıçta "Hiçbiri" seçilidir ve süre alanı kapalıdır', () => {
    adimKur(DOCENT);
    const g = grup(MADDE_7);
    expect([...g.querySelectorAll('label.onay')].map((l) => l.textContent)).toEqual([
      'Sanayi işbirliği yayını', 'Post-doktora', 'Ar-Ge projesi', 'Hiçbiri',
    ]);
    expect(new Set([...g.querySelectorAll('input[type="radio"]')].map((r) => r.name)).size).toBe(1);
    expect(secili(g)).toBe('Hiçbiri');
    expect(alanVarMi('Post-doktora süresi')).toBe(false);
    // Tek başına beyan edilenler anahtar olarak kalır.
    expect(alan('Ders verme ya da tez yönetimi').getAttribute('role')).toBe('switch');
  });

  it('seçim değişince yalnız seçilen beyan kalır; süre alanı yalnız Post-doktora seçilince açılır', () => {
    const b = adimKur(DOCENT);
    alan('Ar-Ge projesi').click();
    expect(b).toMatchObject({ ARGE_PROJESI: true, SANAYI_ISBIRLIGI: false });
    expect(b.POSTDOK_AY).toBeUndefined();

    alan('Post-doktora').click();
    expect(b).toMatchObject({ ARGE_PROJESI: false, SANAYI_ISBIRLIGI: false, POSTDOK_AY: null });
    yaz(alan('Post-doktora süresi'), '8');
    expect(b.POSTDOK_AY).toBe(8);

    alan('Sanayi işbirliği yayını').click();
    expect(b).toMatchObject({ SANAYI_ISBIRLIGI: true, ARGE_PROJESI: false });
    expect(b.POSTDOK_AY).toBeUndefined();
    expect(alanVarMi('Post-doktora süresi')).toBe(false);

    // Geri dönünce yazılmış süre durur.
    alan('Post-doktora').click();
    expect(b.POSTDOK_AY).toBe(8);

    alan('Hiçbiri').click();
    expect(b).toMatchObject({ SANAYI_ISBIRLIGI: false, ARGE_PROJESI: false });
    expect(b.POSTDOK_AY).toBeUndefined();
  });

  it('kayıtlı seçim geri yüklenir; süresi henüz girilmemiş Post-doktora seçimi de korunur', () => {
    adimKur(DOCENT, { POSTDOK_AY: null });
    expect(secili(grup(MADDE_7))).toBe('Post-doktora');
    expect(alan('Post-doktora süresi').value).toBe('');
  });

  it('birden çok beyan taşıyan eski kayıtta koşulu sağlayan seçenek gösterilir', () => {
    const alanlar = beyanAlanlari(kuralSeti, 'DOCENT', 'MUH').filter((a) => a.grup);
    expect(seciliBeyan(alanlar, { POSTDOK_AY: 3, ARGE_PROJESI: true })?.kod).toBe('ARGE_PROJESI');
    expect(seciliBeyan(alanlar, { POSTDOK_AY: 3, ARGE_PROJESI: false })?.kod).toBe('POSTDOK_AY');
    expect(seciliBeyan(alanlar, {})).toBeUndefined();
  });
});

it('profesörde tez yönetimi / TİK / savunma (13f) da tek seçimdir; yeniden atamada grup yoktur', () => {
  const b = adimKur({ kadro: 'PROFESOR', temelAlan: 'MUH' });
  const g = grup(/^Madde 13f: birini seçin/);
  expect(g.querySelectorAll('input[type="radio"]')).toHaveLength(4);
  alan('TİK üyeliği (programsız bölüm)').click();
  expect(b).toMatchObject({ TIK_UYELIGI_PROGRAMSIZ: true, LISANSUSTU_TEZ_YONETIMI: false, TEZ_SAVUNMASI_PROGRAMSIZ: false });
  adimKur({ kadro: 'DR_OGR_YENIDEN', temelAlan: 'MUH' });
  expect(document.querySelector('fieldset')).toBeNull();
});

describe('H-2 ve H-3: jüri / komite üyelerinin adları', () => {
  const alanlar = (kod) => formAlanlari(turBul(kod), kuralSeti, 'DOCENT', 'MUH');
  const adAlanlari = (kod, secenek) =>
    alanlar(kod).filter((a) => a.ad.startsWith('ozellikler.juriUyesi') && a.kosul({ secenek })).map((a) => a.etiket);

  it('yüksek lisansta 3, doktorada 5, TİK’te 3 ad istenir; seçenek seçilmeden alan açılmaz', () => {
    expect(adAlanlari('H-2', null)).toHaveLength(0);
    expect(adAlanlari('H-2', 'yuksekLisans')).toHaveLength(3);
    expect(adAlanlari('H-2', 'doktora')).toHaveLength(5);
    expect(adAlanlari('H-3', 'standart')).toHaveLength(3);
    expect(adAlanlari('H-3', null)).toHaveLength(3);
    expect(alanlar('I-1').some((a) => a.ad.includes('juriUyesi'))).toBe(false);
  });

  it('adlar ve tarih zorunludur; boşluktan oluşan ad kabul edilmez', () => {
    const tam = { baslik: 'TİK', secenek: 'standart', tarih: '2026-12-14', ozellikler: { juriUyesi1: 'A B', juriUyesi2: 'C D', juriUyesi3: 'E F' } };
    expect(faaliyetDogrula(tam, alanlar('H-3'))).toEqual({});
    expect(faaliyetDogrula({ ...tam, tarih: '' }, alanlar('H-3'))).toHaveProperty('tarih');
    expect(faaliyetDogrula({ ...tam, ozellikler: { ...tam.ozellikler, juriUyesi3: '  ' } }, alanlar('H-3')))
      .toEqual({ 'ozellikler.juriUyesi3': 'Bu alan zorunludur' });
  });

  it('seçenek doktoradan yüksek lisansa dönerse fazla adlar rapora yazılmaz', () => {
    const ozellikler = { juriUyesi1: 'A', juriUyesi2: 'B', juriUyesi3: 'C', juriUyesi4: 'D', juriUyesi5: 'E' };
    expect(juriUyeleri({ secenek: 'doktora', ozellikler }, turBul('H-2'))).toHaveLength(5);
    expect(juriUyeleri({ secenek: 'yuksekLisans', ozellikler }, turBul('H-2'))).toEqual(['A', 'B', 'C']);
  });
});

describe('adet koşulunda kullanılacak eser', () => {
  const sec = (kod, kadro = 'DOCENT', temelAlan = 'MUH') =>
    formAlanlari(turBul(kod), kuralSeti, kadro, temelAlan).find((a) => a.ad === 'ozellikler.adetteKullan');

  it('yalnız koşulun saydığı türlerde ve kadrolarda çıkar, maddeyi adıyla söyler', () => {
    expect(sec('A-1a').etiket).toBe('Madde 11b adet koşulunda bu eseri kullan');
    expect(sec('A-3a', 'DOCENT', 'MIM_SOS_SAG').etiket).toMatch(/12b/);
    expect(sec('A-1a', 'PROFESOR').etiket).toMatch(/13b/);
    expect(sec('A-3a')).toBeUndefined();
    expect(sec('A-1a', 'DR_OGR_UYESI')).toBeUndefined();
  });

  it('başlıca eser, kendi tezinden üretilmiş ya da sayılmayan dizindeki eserde kapanır', () => {
    expect(sec('A-1a').kosul({ ozellikler: {} })).toBe(true);
    expect(sec('A-1a').kosul({ baslicaEser: true, ozellikler: {} })).toBe(false);
    expect(sec('A-1a').kosul({ ozellikler: { kendiTezinden: true } })).toBe(false);
    expect(sec('C-2').kosul({ secenek: 'bkciScopus' })).toBe(true);
    expect(sec('C-2').kosul({ secenek: 'ecmPqecJstorDoab' })).toBe(false);
  });
});

it('kayıt normalleştirme: bozuk jüri adı atılır, adet seçimi mantıksal değer olur', () => {
  const d = durumDogrula({
    surum: 1, aday: {}, faaliyetler: [{ id: 'x', kod: 'H-3', ozellikler: { juriUyesi1: 'A B', juriUyesi2: 5, adetteKullan: 'evet' } }],
  });
  expect(d.faaliyetler[0].ozellikler).toEqual({ juriUyesi1: 'A B', adetteKullan: false });
});
