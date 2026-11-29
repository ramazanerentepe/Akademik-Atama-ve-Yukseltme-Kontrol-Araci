// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

export const SIFRE_EN_AZ = 12;
export const SIFRE_EN_FAZLA = 200;
export const SIFRE_EN_FAZLA_BAYT = 72;

/** Şifre alanlarının altında gösterilen kural özeti. */
export const SIFRE_KURAL_METNI = 'En az 12 karakter; en az bir harf ve bir rakam içermeli.';

/**
 * Sunucudaki admin şifre kuralının aynısı: 12–200 karakter (en çok 72 UTF-8 bayt; sunucudaki bcrypt fazlasını keser),
 * en az bir harf (Unicode) ve bir rakam, e-posta adresiyle (büyük/küçük harf duyarsız) aynı olmamalı.
 * Kurallar bu sırayla denetlenir; ilk ihlal edilenin mesajı döner.
 * @param {string} sifre
 * @param {string} [eposta]
 * @returns {string | null} kural ihlal edilmişse Türkçe mesaj, yoksa null
 */
export function sifreHatasi(sifre, eposta) {
  if (typeof sifre !== 'string' || sifre.length < SIFRE_EN_AZ) return `Şifre en az ${SIFRE_EN_AZ} karakter olmalı`;
  if (sifre.length > SIFRE_EN_FAZLA) return `Şifre en fazla ${SIFRE_EN_FAZLA} karakter olabilir`;
  if (new TextEncoder().encode(sifre).length > SIFRE_EN_FAZLA_BAYT) {
    return `Şifre en fazla ${SIFRE_EN_FAZLA_BAYT} bayt olabilir (Türkçe karakterler 2 bayt sayılır)`;
  }
  if (!/\p{L}/u.test(sifre) || !/\p{Nd}/u.test(sifre)) return 'Şifre en az bir harf ve bir rakam içermeli';
  if (eposta && sifre.toLowerCase() === eposta.trim().toLowerCase()) return 'Şifre e-posta adresiyle aynı olamaz';
  return null;
}
