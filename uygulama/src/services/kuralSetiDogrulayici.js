// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { isDeepStrictEqual } from 'node:util';
import { HesaplamaMotoru, KuralSeti } from '../utils/hesaplama.js';
import { HttpHatasi } from '../utils/HttpHatasi.js';

/** Hesaplama paketinin desteklediği kadro ve temel alan çiftleri. */
const KADRO_ALAN_CIFTLERI = [
  ['DR_OGR_UYESI', 'MUH'],
  ['DR_OGR_UYESI', 'MIM_SOS_SAG'],
  ['DR_OGR_YENIDEN', 'MUH'],
  ['DR_OGR_YENIDEN', 'MIM_SOS_SAG'],
  ['DOCENT', 'MUH'],
  ['DOCENT', 'MIM_SOS_SAG'],
  ['PROFESOR', 'MUH'],
  ['PROFESOR', 'MIM_SOS_SAG'],
];

export const KORUMA_MESAJI = 'Bu alan panelden değiştirilemez';

/**
 * Değişiklikten sonraki kural setinin hesaplama motoruyla kurulabildiğini ve her kadro/alan
 * çifti için koşulların oluşturulup boş bir hesaplamanın çalıştığını doğrular.
 * @param {Object<string, any>} json yönetim biçimindeki kural seti JSON'u
 * @returns {void}
 * @throws {HttpHatasi} 400, kural seti bozuksa
 */
export function kuralSetiniDogrula(json) {
  try {
    const ks = KuralSeti.jsondanOlustur(json);
    for (const [kadro, temelAlan] of KADRO_ALAN_CIFTLERI) {
      ks.kosullar(kadro, temelAlan);
      new HesaplamaMotoru(ks).calistir([], { kadro, temelAlan, doktoraTarihi: null, docentlikTarihi: null });
    }
  } catch (hata) {
    throw new HttpHatasi(400, `Değişiklik kural setini bozuyor: ${/** @type {any} */ (hata)?.message ?? hata}`);
  }
}

/** @param {any} x */
const duzNesne = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** @param {any} x */
const negatifOlmayanSayi = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Yalnızca tam sayı olabilen yaprak anahtarları (adet, yıl ve ay sayıları). */
const TAM_SAYI_ANAHTARLARI = new Set(['adet', 'maxAdet', 'pencereYil', 'gerekliAdet', 'bursiyerMinAy']);

/**
 * Sıfır ya da daha büyük olmayan sayı yapraklarının yollarını `sonuc`a ekler.
 * @param {any} x
 * @param {string} yol
 * @param {string[]} sonuc
 */
function gecersizSayilariTopla(x, yol, sonuc) {
  if (typeof x === 'number') {
    if (!negatifOlmayanSayi(x)) sonuc.push(yol);
  } else if (Array.isArray(x)) {
    x.forEach((e, i) => gecersizSayilariTopla(e, `${yol}[${i}]`, sonuc));
  } else if (duzNesne(x)) {
    for (const k of Object.keys(x)) gecersizSayilariTopla(x[k], yol ? `${yol}.${k}` : k, sonuc);
  }
}

/**
 * Tam sayı olması gereken yapraklardan tam sayı olmayanların yollarını `sonuc`a ekler.
 * @param {any} x
 * @param {string} yol
 * @param {string[]} sonuc
 * @param {boolean} [hepsi] altındaki bütün sayılar tam sayı olmalı (seçenek koduna göre jüri üye sayıları)
 */
function tamSayiOlmayanlariTopla(x, yol, sonuc, hepsi = false) {
  if (!duzNesne(x)) return;
  for (const k of Object.keys(x)) {
    const altYol = yol ? `${yol}.${k}` : k;
    if (typeof x[k] === 'number' && (hepsi || TAM_SAYI_ANAHTARLARI.has(k)) && !Number.isInteger(x[k])) sonuc.push(altYol);
    else tamSayiOlmayanlariTopla(x[k], altYol, sonuc, hepsi || k === 'juriUyeSayisi');
  }
}

/**
 * @param {any} mevcut
 * @param {any} gelen
 * @param {string} yol
 * @param {string[]} ihlaller
 */
function yapiyiKarsilastir(mevcut, gelen, yol, ihlaller) {
  if (duzNesne(mevcut) && duzNesne(gelen)) {
    for (const k of Object.keys(gelen)) {
      const altYol = yol ? `${yol}.${k}` : k;
      if (!Object.hasOwn(mevcut, k)) ihlaller.push(altYol);
      else yapiyiKarsilastir(mevcut[k], gelen[k], altYol, ihlaller);
    }
    return;
  }
  if (isDeepStrictEqual(mevcut, gelen)) return;
  if (negatifOlmayanSayi(mevcut) && negatifOlmayanSayi(gelen)) return;
  ihlaller.push(yol || '(kök)');
}

/**
 * @param {any} mevcut
 * @param {any} gelen
 * @returns {any}
 */
function birlestir(mevcut, gelen) {
  if (!(duzNesne(mevcut) && duzNesne(gelen))) return gelen;
  const sonuc = { ...mevcut };
  for (const k of Object.keys(gelen)) sonuc[k] = birlestir(mevcut[k], gelen[k]);
  return sonuc;
}

/**
 * Panelden gelen parametre nesnesini mevcut değerin üzerine birleştirir. Sonuç yalnızca mevcut ve
 * yeni değeri sıfır ya da daha büyük sayı olan yapraklarda farklı olabilir; anahtar eklemek,
 * metin, mantıksal değer ya da dizi değiştirmek yasaktır.
 * @param {Object<string, any>} mevcut
 * @param {Object<string, any>} gelen
 * @returns {Object<string, any>} birleştirilmiş yeni parametreler
 * @throws {HttpHatasi} 400
 */
export function parametreleriBirlestir(mevcut, gelen) {
  const gecersiz = /** @type {string[]} */ ([]);
  gecersizSayilariTopla(gelen, '', gecersiz);
  if (gecersiz.length > 0) {
    throw new HttpHatasi(400, 'Sayısal değerler sıfır ya da daha büyük olmalıdır', gecersiz);
  }
  const tamSayiOlmayan = /** @type {string[]} */ ([]);
  tamSayiOlmayanlariTopla(gelen, '', tamSayiOlmayan);
  if (tamSayiOlmayan.length > 0) {
    throw new HttpHatasi(400, 'Bu alan tam sayı olmalıdır', tamSayiOlmayan);
  }
  const ihlaller = /** @type {string[]} */ ([]);
  yapiyiKarsilastir(mevcut, gelen, '', ihlaller);
  if (ihlaller.length > 0) throw new HttpHatasi(400, KORUMA_MESAJI, ihlaller);
  return birlestir(mevcut, gelen);
}
