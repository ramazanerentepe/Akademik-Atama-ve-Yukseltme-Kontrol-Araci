// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

export const SIFRE_EN_AZ = 12;
export const SIFRE_EN_FAZLA = 200;
export const SIFRE_EN_FAZLA_BAYT = 72;

/** İlk kurulumdaki ADMIN_SIFRE kurala uymadığında verilen uyarı (şifreyi içermez). */
export const ZAYIF_ADMIN_SIFRE_UYARISI =
  'ADMIN_SIFRE güvenlik kuralına uymuyor (en az 12 karakter, harf ve rakam); panelden değiştirin';

/**
 * Admin şifre kuralı: 12–200 karakter (en çok 72 UTF-8 bayt; bcrypt fazlasını keser), en az bir harf (Unicode, Türkçe dahil) ve bir rakam,
 * e-posta adresiyle (büyük/küçük harf duyarsız) aynı olmamalı.
 * @param {string} sifre
 * @param {string} [eposta]
 * @returns {string | null} kural ihlal edilmişse Türkçe mesaj, yoksa null
 */
export function sifreHatasi(sifre, eposta) {
  if (typeof sifre !== 'string' || sifre.length < SIFRE_EN_AZ) return `Şifre en az ${SIFRE_EN_AZ} karakter olmalı`;
  if (sifre.length > SIFRE_EN_FAZLA) return `Şifre en fazla ${SIFRE_EN_FAZLA} karakter olabilir`;
  if (Buffer.byteLength(sifre, 'utf8') > SIFRE_EN_FAZLA_BAYT) {
    return `Şifre en fazla ${SIFRE_EN_FAZLA_BAYT} bayt olabilir (Türkçe karakterler 2 bayt sayılır)`;
  }
  if (!/\p{L}/u.test(sifre) || !/\p{Nd}/u.test(sifre)) return 'Şifre en az bir harf ve bir rakam içermeli';
  if (eposta && sifre.toLowerCase() === eposta.trim().toLowerCase()) return 'Şifre e-posta adresiyle aynı olamaz';
  return null;
}
