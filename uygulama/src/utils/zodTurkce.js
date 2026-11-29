// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { z } from 'zod';

/** Zod'un tür adlarının Türkçesi. */
const TUR_ADLARI = /** @type {Record<string, string>} */ ({
  string: 'metin',
  number: 'sayı',
  nan: 'geçersiz sayı',
  integer: 'tam sayı',
  float: 'ondalıklı sayı',
  boolean: 'doğru/yanlış değeri',
  date: 'tarih',
  bigint: 'büyük tam sayı',
  symbol: 'sembol',
  function: 'fonksiyon',
  undefined: 'tanımsız değer',
  null: 'boş değer',
  array: 'liste',
  object: 'nesne',
  map: 'harita',
  set: 'küme',
  promise: 'söz',
  void: 'boş',
  never: 'hiçbiri',
  unknown: 'bilinmeyen',
  any: 'herhangi',
});

/** @param {unknown} tur */
const turAdi = (tur) => TUR_ADLARI[String(tur)] ?? String(tur);

/** @param {unknown} deger */
const metin = (deger) => (typeof deger === 'string' ? `"${deger}"` : String(deger));

/** @param {any} s */
function dizgeDogrulamasi(s) {
  const dogrulama = s.validation;
  if (typeof dogrulama === 'object' && dogrulama !== null) {
    if ('includes' in dogrulama) return `"${dogrulama.includes}" ifadesini içermeli`;
    if ('startsWith' in dogrulama) return `"${dogrulama.startsWith}" ile başlamalı`;
    if ('endsWith' in dogrulama) return `"${dogrulama.endsWith}" ile bitmeli`;
    return 'Geçersiz metin';
  }
  switch (dogrulama) {
    case 'email': return 'Geçerli bir e-posta adresi girin';
    case 'url': return 'Geçerli bir URL girin';
    case 'uuid': return 'Geçerli bir UUID girin';
    case 'cuid':
    case 'cuid2':
    case 'ulid': return 'Geçerli bir kimlik girin';
    case 'emoji': return 'Emoji olmalı';
    case 'regex': return 'Geçersiz biçim';
    case 'datetime': return 'Geçerli bir tarih ve saat girin';
    case 'date': return 'Geçerli bir tarih girin';
    case 'time': return 'Geçerli bir saat girin';
    case 'duration': return 'Geçerli bir süre girin';
    case 'ip': return 'Geçerli bir IP adresi girin';
    case 'base64': return 'Geçerli bir base64 metni girin';
    default: return 'Geçersiz metin';
  }
}

/**
 * Zod 3 için Türkçe hata haritası. Doğrulama kuralına açıkça yazılmış mesajlar (ör. `.refine(..., { message })`)
 * bu haritadan geçmez, olduğu gibi kalır; yalnızca varsayılan İngilizce mesajlar Türkçeleşir.
 * @type {import('zod').ZodErrorMap}
 */
export const turkceHataHaritasi = (hata) => {
  const h = /** @type {any} */ (hata);
  switch (h.code) {
    case 'invalid_type':
      if (h.received === 'undefined') return { message: 'Bu alan zorunludur' };
      if (h.received === 'null' && h.expected !== 'null') return { message: `${turAdi(h.expected)} bekleniyordu, boş değer alındı` };
      return { message: `${turAdi(h.expected)} bekleniyordu, ${turAdi(h.received)} alındı` };
    case 'invalid_literal':
      return { message: `Geçersiz değer, beklenen: ${JSON.stringify(h.expected)}` };
    case 'unrecognized_keys':
      return { message: `Tanınmayan alan: ${h.keys.map((/** @type {string} */ k) => `"${k}"`).join(', ')}` };
    case 'invalid_union':
      return { message: 'Geçersiz değer' };
    case 'invalid_union_discriminator':
      return { message: `Geçersiz seçim, olabilecek değerler: ${h.options.map(metin).join(', ')}` };
    case 'invalid_enum_value':
      return { message: `Geçersiz değer, olabilecek değerler: ${h.options.map(metin).join(', ')}` };
    case 'invalid_arguments':
      return { message: 'Geçersiz fonksiyon argümanları' };
    case 'invalid_return_type':
      return { message: 'Geçersiz fonksiyon dönüş değeri' };
    case 'invalid_date':
      return { message: 'Geçersiz tarih' };
    case 'invalid_string':
      return { message: dizgeDogrulamasi(h) };
    case 'too_small': {
      const alt = h.inclusive ? h.minimum : null;
      if (h.type === 'array') {
        if (h.exact) return { message: `Tam olarak ${h.minimum} öğe olmalı` };
        return { message: h.inclusive ? `En az ${h.minimum} öğe olmalı` : `${h.minimum} öğeden fazla olmalı` };
      }
      if (h.type === 'string') {
        if (h.exact) return { message: `Tam olarak ${h.minimum} karakter olmalı` };
        return { message: h.inclusive ? `En az ${h.minimum} karakter olmalı` : `${h.minimum} karakterden uzun olmalı` };
      }
      if (h.type === 'number' || h.type === 'bigint') {
        if (h.exact) return { message: `Tam olarak ${h.minimum} olmalı` };
        return { message: h.inclusive ? `${alt} ya da daha büyük olmalı` : `${h.minimum} değerinden büyük olmalı` };
      }
      if (h.type === 'date') return { message: `${new Date(Number(h.minimum)).toISOString()} tarihinden sonra olmalı` };
      return { message: 'Değer çok küçük' };
    }
    case 'too_big': {
      if (h.type === 'array') {
        if (h.exact) return { message: `Tam olarak ${h.maximum} öğe olmalı` };
        return { message: h.inclusive ? `En fazla ${h.maximum} öğe olmalı` : `${h.maximum} öğeden az olmalı` };
      }
      if (h.type === 'string') {
        if (h.exact) return { message: `Tam olarak ${h.maximum} karakter olmalı` };
        return { message: h.inclusive ? `En fazla ${h.maximum} karakter olmalı` : `${h.maximum} karakterden kısa olmalı` };
      }
      if (h.type === 'number' || h.type === 'bigint') {
        if (h.exact) return { message: `Tam olarak ${h.maximum} olmalı` };
        return { message: h.inclusive ? `${h.maximum} ya da daha küçük olmalı` : `${h.maximum} değerinden küçük olmalı` };
      }
      if (h.type === 'date') return { message: `${new Date(Number(h.maximum)).toISOString()} tarihinden önce olmalı` };
      return { message: 'Değer çok büyük' };
    }
    case 'custom':
      return { message: 'Geçersiz değer' };
    case 'invalid_intersection_types':
      return { message: 'Değerler birleştirilemedi' };
    case 'not_multiple_of':
      return { message: `${h.multipleOf} sayısının katı olmalı` };
    case 'not_finite':
      return { message: 'Sonlu bir sayı olmalı' };
    default:
      return { message: 'Geçersiz değer' };
  }
};

/** Türkçe hata haritasını Zod'un genel haritası olarak kurar (modül yüklenince bir kez çalışır). */
z.setErrorMap(turkceHataHaritasi);
