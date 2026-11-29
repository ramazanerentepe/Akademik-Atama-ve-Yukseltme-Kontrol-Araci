// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Yönetim sayfalarının ortak yardımcıları: Türkçe sayı yazma/çözme ve sunucu hatasının metne çevrilmesi.
 */

/**
 * Sayıyı Türkçe biçimde (virgüllü) yazar: 0.95 → "0,95".
 * @param {unknown} deger
 */
export function sayiYaz(deger) {
  return String(deger).replace('.', ',');
}

/**
 * Girdiyi sıfır ya da daha büyük sayıya çevirir (ondalık ayracı virgül ya da nokta olabilir).
 * Geçersizse `null` döner.
 * @param {string} metin
 * @param {boolean} [tamSayi]
 * @returns {number | null}
 */
export function sayiCoz(metin, tamSayi = false) {
  const temiz = String(metin).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(temiz)) return null;
  const sayi = Number(temiz);
  if (!Number.isFinite(sayi)) return null;
  if (tamSayi && !Number.isInteger(sayi)) return null;
  return sayi;
}

/**
 * Sunucu hatasını kullanıcıya gösterilecek metne çevirir; ayrıntıdaki alan yolları eklenir.
 * @param {any} err
 * @param {string} [varsayilan]
 * @returns {string}
 */
export function hataMetni(err, varsayilan = 'Kaydedilemedi.') {
  const temel = err?.mesaj ?? err?.message ?? varsayilan;
  const ayrinti = err?.ayrinti;
  if (Array.isArray(ayrinti)) {
    const parcalar = ayrinti
      .map((/** @type {any} */ a) => (typeof a === 'string' ? a : a?.message))
      .filter(Boolean);
    if (parcalar.length > 0) return `${temel}: ${parcalar.join(', ')}`;
  }
  return temel;
}
