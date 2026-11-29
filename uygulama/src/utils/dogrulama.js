// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HttpHatasi } from './HttpHatasi.js';

/**
 * Yol parametresini kayıt kimliğine çevirir; geçersizse 404.
 * @param {string} deger
 * @returns {number}
 */
export function kayitIdCoz(deger) {
  if (!/^\d{1,9}$/.test(deger)) throw new HttpHatasi(404, 'Kayıt bulunamadı');
  return Number(deger);
}
