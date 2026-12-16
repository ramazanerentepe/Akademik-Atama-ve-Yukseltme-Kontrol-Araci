// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el, kimlikUret, yerlestir } from '../yardimcilar.js';
import { hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

/** Yalnızca tam sayı olabilen yaprak anahtarları (sunucudakiyle aynı). */
const TAM_SAYI_ANAHTARLARI = new Set(['adet', 'maxAdet', 'pencereYil', 'gerekliAdet', 'bursiyerMinAy']);

const duzNesne = (/** @type {unknown} */ x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** @param {unknown} x */
function saltMetin(x) {
  if (Array.isArray(x)) return x.map((e) => (typeof e === 'object' && e !== null ? JSON.stringify(e) : String(e))).join(', ');
  if (typeof x === 'boolean') return x ? 'evet' : 'hayır';
  if (x === null || x === undefined) return '—';
  return String(x);
}

/**
 * Nesneyi gezip sayısal yaprakları (düzenlenebilir) ve diğer yaprakları (salt okunur) ayırır.
 * @param {any} deger
 * @param {string[]} [yol]
 * @param {{ sayisal: { yol: string[], deger: number }[], salt: { yol: string[], metin: string }[] }} [sonuc]
 */
export function yapraklariTopla(deger, yol = [], sonuc = { sayisal: [], salt: [] }) {
  if (duzNesne(deger)) {
    for (const k of Object.keys(deger)) yapraklariTopla(deger[k], [...yol, k], sonuc);
  } else if (typeof deger === 'number' && Number.isFinite(deger)) {
    sonuc.sayisal.push({ yol, deger });
  } else {
    sonuc.salt.push({ yol, metin: saltMetin(deger) });
  }
  return sonuc;
}

/** Nesnede düzenlenebilir (sayısal) yaprak var mı? @param {unknown} x @returns {boolean} */
export function sayisalParametreVarMi(x) {
  if (typeof x === 'number') return Number.isFinite(x);
  if (duzNesne(x)) return Object.values(/** @type {object} */ (x)).some(sayisalParametreVarMi);
  return false;
}

/** @param {{ yol: string[], deger: number }[]} degisiklikler */
function icIceKoy(degisiklikler) {
  /** @type {Object<string, any>} */
  const kok = {};
  for (const { yol, deger } of degisiklikler) {
    let hedef = kok;
    yol.slice(0, -1).forEach((k) => {
      hedef[k] ??= {};
      hedef = hedef[k];
    });
    hedef[yol[yol.length - 1]] = deger;
  }
  return kok;
}

const anahtarOf = (/** @type {string[]} */ yol) => yol.join('.');

/**
 * Parametre nesnesindeki her sayısal yaprak için sayı alanı, diğer yapraklar için salt okunur metin gösterir.
 * "Kaydet" yalnızca değişen sayısal yaprakları iç içe nesne olarak `onKaydet`e verir (sunucu birleştirir).
 * `onKaydet` reddederse sunucu gerekçesi gösterilir; her durumda alanlar kayıtlı değerlere döner.
 * Kaydedilmemiş düzenleme `kaydedilmemis` deposuna bildirilir. `guncelle(yeniDeger)` sunucudan gelen değeri
 * yerleştirir; kullanıcının değiştirdiği alanlar korunur.
 * @param {{
 *   deger: any,
 *   onKaydet: (degisen: Object<string, any>) => Promise<unknown>,
 *   etiketOnEki?: string,
 *   kaydedilmemis?: import('./duzen.js').KaydedilmemisDeposu,
 * }} secenekler
 */
export function sayisalDuzenleyiciOlustur({ deger, onKaydet, etiketOnEki = '', kaydedilmemis }) {
  const kimlik = kimlikUret('parametre');
  /** @type {Map<string, string>} */
  const girdi = new Map();
  let kaydediliyor = false;
  let mevcut = deger ?? {};
  let yapraklar = yapraklariTopla(mevcut);
  /** @type {Map<string, HTMLInputElement>} */
  let alanlar = new Map();

  const hataAlani = el('div', { hidden: true });
  const govde = el('div', { sinif: 'yigin yigin--dar' });
  const kaydetDugmesi = /** @type {HTMLButtonElement} */ (
    el('button', { type: 'submit', sinif: 'dugme dugme--ana dugme--kucuk', metin: 'Kaydet', disabled: true })
  );
  const form = /** @type {HTMLFormElement} */ (
    el('form', { sinif: 'yigin yigin--dar parametre-duzenleyici', novalidate: true, onSubmit: kaydet }, hataAlani, govde)
  );

  /** @param {string} metin */
  function hataGoster(metin) {
    hataAlani.replaceChildren(...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin })] : []));
    hataAlani.hidden = !metin;
  }

  const degisenler = () =>
    yapraklar.sayisal.filter((y) => girdi.has(anahtarOf(y.yol)) && girdi.get(anahtarOf(y.yol)) !== sayiYaz(y.deger));

  function durumuGuncelle() {
    const degisen = degisenler();
    kaydetDugmesi.disabled = degisen.length === 0 || kaydediliyor;
    kaydedilmemis?.isaretle(
      kimlik,
      degisen.length > 0 ? `${etiketOnEki || 'Parametre'}: kaydedilmemiş düzenlemeler var` : null,
    );
  }

  function ciz() {
    const odak = /** @type {HTMLElement|null} */ (document.activeElement);
    const odakAnahtari = odak && form.contains(odak) ? odak.dataset.anahtar : undefined;
    alanlar = new Map();
    if (yapraklar.sayisal.length === 0 && yapraklar.salt.length === 0) {
      govde.replaceChildren(el('p', { sinif: 'kucuk soluk', metin: 'Parametre yok.' }));
      return;
    }
    const alanOgeleri = yapraklar.sayisal.map((y) => {
      const ad = anahtarOf(y.yol);
      const alanKimligi = kimlikUret('parametre-alani');
      const girdiOgesi = /** @type {HTMLInputElement} */ (
        el('input', {
          id: alanKimligi,
          sinif: 'alan__girdi',
          type: 'text',
          inputmode: 'decimal',
          autocomplete: 'off',
          'aria-label': `${etiketOnEki} ${ad}`.trim(),
          veri: { anahtar: ad },
          value: girdi.get(ad) ?? sayiYaz(y.deger),
          onInput: (/** @type {Event} */ o) => {
            girdi.set(ad, /** @type {HTMLInputElement} */ (o.target).value);
            durumuGuncelle();
          },
        })
      );
      alanlar.set(ad, girdiOgesi);
      return el(
        'div',
        { sinif: 'alan parametre-duzenleyici__alan' },
        el('label', { sinif: 'alan__etiket', for: alanKimligi, metin: ad }),
        el('div', { sinif: 'alan__kutu' }, girdiOgesi),
      );
    });
    yerlestir(
      govde,
      alanOgeleri.length > 0 ? el('div', { sinif: 'parametre-duzenleyici__alanlar' }, alanOgeleri) : null,
      ...yapraklar.salt.map((y) => el('p', { sinif: 'kucuk soluk', metin: `${anahtarOf(y.yol)}: ${y.metin}` })),
      alanOgeleri.length > 0 ? el('div', null, kaydetDugmesi) : null,
    );
    if (odakAnahtari) alanlar.get(odakAnahtari)?.focus();
    durumuGuncelle();
  }

  /** Alan yapısı aynıysa yalnızca değerleri yazar (odak ve imleç korunur), değilse yeniden çizer. */
  function degerleriYaz() {
    const ayniYapi =
      alanlar.size === yapraklar.sayisal.length && yapraklar.sayisal.every((y) => alanlar.has(anahtarOf(y.yol)));
    if (!ayniYapi) {
      ciz();
      return;
    }
    for (const y of yapraklar.sayisal) {
      const ad = anahtarOf(y.yol);
      const oge = /** @type {HTMLInputElement} */ (alanlar.get(ad));
      const yeni = girdi.get(ad) ?? sayiYaz(y.deger);
      if (oge.value !== yeni) oge.value = yeni;
    }
    const saltlar = govde.querySelectorAll(':scope > p');
    yapraklar.salt.forEach((y, i) => {
      if (saltlar[i]) saltlar[i].textContent = `${anahtarOf(y.yol)}: ${y.metin}`;
    });
    durumuGuncelle();
  }

  /** @param {SubmitEvent} olay */
  async function kaydet(olay) {
    olay.preventDefault();
    const degisen = degisenler();
    if (degisen.length === 0 || kaydediliyor) return;
    /** @type {{ yol: string[], deger: number }[]} */
    const degisiklikler = [];
    for (const y of degisen) {
      const ad = anahtarOf(y.yol);
      const tam = TAM_SAYI_ANAHTARLARI.has(y.yol[y.yol.length - 1]) || y.yol.includes('juriUyeSayisi');
      const metin = girdi.get(ad) ?? '';
      const sayi = sayiCoz(metin, tam);
      if (sayi === null) {
        hataGoster(tam && sayiCoz(metin) !== null ? `Bu alan tam sayı olmalıdır: ${ad}` : `Geçerli bir sayı girin: ${ad}`);
        alanlar.get(ad)?.focus();
        return;
      }
      degisiklikler.push({ yol: y.yol, deger: sayi });
    }
    kaydediliyor = true;
    durumuGuncelle();
    try {
      await onKaydet(icIceKoy(degisiklikler));
      hataGoster('');
    } catch (err) {
      hataGoster(hataMetni(err));
    } finally {
      girdi.clear();
      kaydediliyor = false;
      degerleriYaz();
    }
  }

  ciz();
  return {
    oge: form,
    /** @param {any} yeniDeger */
    guncelle(yeniDeger) {
      mevcut = yeniDeger ?? {};
      yapraklar = yapraklariTopla(mevcut);
      degerleriYaz();
    },
    /** Düzenleyici kaldırılırken kaydedilmemiş işaretini siler. */
    yokEt() {
      kaydedilmemis?.isaretle(kimlik, null);
    },
  };
}
