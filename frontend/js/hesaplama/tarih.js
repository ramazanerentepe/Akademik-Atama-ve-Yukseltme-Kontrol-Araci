// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Giriş tarihini UTC gece yarısı olarak çözer. Girdi sözleşmesi `YYYY-MM-DD`
 * metnidir (ya da `Date`); `null`, `undefined` ve `''` eksik sayılır ve null döner.
 * Geçersiz tarihte `Error` fırlatır; mesajda `ad` yer alır.
 * @param {any} deger
 * @param {string} ad hata mesajında geçen alan adı
 * @returns {Date|null}
 */
export function tarihCoz(deger, ad) {
  if (deger === undefined || deger === null || deger === '') return null;
  const tarih = new Date(deger);
  if (Number.isNaN(tarih.getTime())) {
    throw new Error(`Geçersiz tarih (${ad}): ${String(deger)}`);
  }
  return tarih;
}
