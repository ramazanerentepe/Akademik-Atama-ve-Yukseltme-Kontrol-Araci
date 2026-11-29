// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Ortak yardımcılar: tarih ve sayı biçimleme, güvenli DOM oluşturma, ikon ve ekran sorgusu.
 * Kullanıcı ya da sunucu verisi her zaman metin düğümü (textContent) olarak yazılır; innerHTML kullanılmaz.
 */

const iki = (/** @type {number} */ n) => String(n).padStart(2, '0');

/**
 * 'YYYY-MM-DD' metnini parçalarından 'GG.AA.YYYY' yapar (Date kullanılmaz, saat dilimi kayması olmaz).
 * İçinde 'T' olan ISO tarih-saat metni anı belirtir; yerel saate çevrilip yerel tarihi yazılır.
 * Tanınmayan ya da boş girdi '' döner.
 * @param {string|null|undefined} metin
 * @returns {string}
 */
export function tarihYaz(metin) {
  if (typeof metin === 'string' && metin.includes('T')) {
    const an = new Date(metin);
    if (Number.isNaN(an.getTime())) return '';
    return `${iki(an.getDate())}.${iki(an.getMonth() + 1)}.${an.getFullYear()}`;
  }
  const eslesme = /^(\d{4})-(\d{2})-(\d{2})/.exec(metin ?? '');
  return eslesme ? `${eslesme[3]}.${eslesme[2]}.${eslesme[1]}` : '';
}

/** Bugünün yerel tarihi 'YYYY-MM-DD' olarak. */
export function bugunMetni() {
  const t = new Date();
  return `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
}

/**
 * Sayıyı en çok 2 ondalıkla, Türkçe virgüllü biçimde yazar (118.5 → "118,5").
 * @param {unknown} deger
 * @returns {string}
 */
export function sayiMetni(deger) {
  const yuvarlanmis = Math.round((Number(deger) + Number.EPSILON) * 100) / 100;
  return String(yuvarlanmis).replace('.', ',');
}

/**
 * @typedef {Node | string | number | null | undefined | false} Cocuk
 */

/**
 * Öğe oluşturur. Özellikler:
 * - `sinif`: className, `metin`: textContent, `veri`: dataset alanları,
 * - `value` / `checked`: özellik olarak atanır,
 * - `onClick`, `onInput` …: olay dinleyicisi (adın küçük harfli hâli),
 * - küçük harfli `onxxx` anahtarı hata fırlatır (satır içi olay özniteliği CSP'ye aykırıdır),
 * - diğerleri öznitelik olur; `true` boş öznitelik, `false` / `null` / `undefined` atlanır.
 * Satır içi stil desteklenmez (CSP): görünüm sınıflarla, görünürlük `hidden` ile verilir.
 * @param {string} etiket
 * @param {Object<string, any> | null} [ozellikler]
 * @param {...(Cocuk | Cocuk[])} cocuklar
 * @returns {HTMLElement}
 */
export function el(etiket, ozellikler = null, ...cocuklar) {
  const oge = document.createElement(etiket);
  for (const [ad, deger] of Object.entries(ozellikler ?? {})) {
    if (deger === undefined || deger === null || deger === false) continue;
    if (ad === 'style') throw new Error('Satır içi stil kullanılmaz; sınıf kullanın.');
    if (/^on[a-z]+$/.test(ad)) throw new Error(`Olay özniteliği (${ad}) yazılamaz; onClick biçiminde dinleyici verin.`);
    if (ad === 'sinif') oge.className = String(deger);
    else if (ad === 'metin') oge.textContent = String(deger);
    else if (ad === 'veri') Object.assign(oge.dataset, deger);
    else if (ad === 'value' || ad === 'checked') /** @type {any} */ (oge)[ad] = deger;
    else if (/^on[A-Z]/.test(ad) && typeof deger === 'function') oge.addEventListener(ad.slice(2).toLowerCase(), deger);
    else if (deger === true) oge.setAttribute(ad, '');
    else oge.setAttribute(ad, String(deger));
  }
  cocuklarEkle(oge, cocuklar);
  return oge;
}

/**
 * Öğenin içeriğini verilen çocuklarla değiştirir. Yerleşik replaceChildren'dan farkı: false, null ve undefined
 * atlanır (yerleşik yöntem bunları "false"/"null" metni olarak yazar), diziler düzleştirilir.
 * `kosul && el(...)` ya da `kosul ? el(...) : null` biçimindeki çocuklar için bunu kullanın.
 * @param {Element} oge
 * @param {...any} cocuklar
 */
export function yerlestir(oge, ...cocuklar) {
  oge.replaceChildren();
  cocuklarEkle(oge, cocuklar);
}

/**
 * @param {Element} oge
 * @param {any[]} cocuklar
 */
function cocuklarEkle(oge, cocuklar) {
  for (const c of cocuklar.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    oge.append(typeof c === 'number' ? String(c) : c);
  }
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Sprite'tan dekoratif ikon (ekran okuyucudan gizli).
 * @param {string} ad `/img/ikonlar.svg` içindeki sembol kimliği
 * @param {string} [sinif] ek sınıf
 * @returns {SVGSVGElement}
 */
export function ikon(ad, sinif = '') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', `ikon ${sinif}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const kullan = document.createElementNS(SVG, 'use');
  kullan.setAttribute('href', `/img/ikonlar.svg#${ad}`);
  svg.append(kullan);
  return svg;
}

let sayac = 0;
/**
 * Sayfa içinde benzersiz kimlik üretir.
 * @param {string} onek
 */
export function kimlikUret(onek) {
  sayac += 1;
  return `${onek}-${sayac}`;
}

/**
 * CSS ortam sorgusu; matchMedia yoksa (ör. test ortamı) eşleşmez sayılır.
 * @param {string} sorgu
 */
export function ekranSorgusu(sorgu) {
  const m = typeof window.matchMedia === 'function' ? window.matchMedia(sorgu) : null;
  return {
    get eslesir() {
      return Boolean(m?.matches);
    },
    /** @param {() => void} dinleyici @returns {() => void} aboneliği bırakır */
    dinle(dinleyici) {
      m?.addEventListener?.('change', dinleyici);
      return () => m?.removeEventListener?.('change', dinleyici);
    },
  };
}

/**
 * sessionStorage'a güvenli erişim (gizli mod ya da politika engelinde sessizce vazgeçer).
 */
export const oturumDeposu = {
  /** @param {string} anahtar */
  al(anahtar) {
    try {
      return sessionStorage.getItem(anahtar);
    } catch {
      return null;
    }
  },
  /** @param {string} anahtar @param {string} deger */
  yaz(anahtar, deger) {
    try {
      sessionStorage.setItem(anahtar, deger);
    } catch {
      // Yazılamazsa bilgi yalnızca kaybolur; akış sürer.
    }
  },
  /** @param {string} anahtar */
  sil(anahtar) {
    try {
      sessionStorage.removeItem(anahtar);
    } catch {
      // Yok sayılır.
    }
  },
};
