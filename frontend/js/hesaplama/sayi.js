// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Puan hesaplarında kullanılan yuvarlama ve Türkçe sayı biçimleme yardımcıları.

/**
 * Sayıyı 2 ondalık haneye yuvarlar.
 * @param {number} x
 * @returns {number}
 */
export function yuvarla(x) {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/**
 * Gereksiz sıfırsız, virgüllü gösterim ("118,5").
 * @param {number} x
 * @returns {string}
 */
export function sayiYaz(x) {
  return String(yuvarla(x)).replace('.', ',');
}

/**
 * Her zaman 2 haneli, virgüllü gösterim ("0,50").
 * @param {number} x
 * @returns {string}
 */
export function ikiHane(x) {
  return yuvarla(x).toFixed(2).replace('.', ',');
}
