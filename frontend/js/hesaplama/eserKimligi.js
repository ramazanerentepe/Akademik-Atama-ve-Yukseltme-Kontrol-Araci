// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/** Türkçe harflerin Latin karşılıkları (büyük harfler önce küçültülür). */
const KATLAMA = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

/**
 * Mükerrer eser karşılaştırması için başlığı sadeleştirir: Türkçe kurallarla küçük harf, Türkçe ve
 * aksanlı harfleri katlama (ç→c, ğ→g, ı/i→i, ö→o, ş→s, ü→u, é→e), harf ve rakam dışındaki her şeyi
 * boşluğa çevirme, boşlukları teke indirme. Metin değilse ya da geriye bir şey kalmazsa ''.
 * @param {unknown} baslik
 * @returns {string}
 */
export function baslikNormalle(baslik) {
  if (typeof baslik !== 'string') return '';
  return baslik
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (h) => /** @type {Object<string, string>} */ (KATLAMA)[h])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * İsteğe bağlı eser kimliğini (DOI, ISBN …) sadeleştirir: küçük harf, `https://doi.org/`, `doi:` ve
 * `isbn` ön ekleri atılır; boşluk ve tireler silinir. Metin değilse ya da boşsa ''.
 * @param {unknown} kimlik
 * @returns {string}
 */
export function kimlikNormalle(kimlik) {
  if (typeof kimlik !== 'string') return '';
  return kimlik
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .replace(/^(doi|isbn)(-1[03])?\s*:?\s*/, '')
    .replace(/[\s\-‐-―]+/g, '');
}
