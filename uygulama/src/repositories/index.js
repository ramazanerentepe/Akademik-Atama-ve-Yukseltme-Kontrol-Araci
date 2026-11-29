// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { adminRepository } from './adminRepository.js';
import { kuralSetiRepository } from './kuralSetiRepository.js';
import { islem } from './islem.js';

/**
 * Havuzdan depo takımını kurar. `islem(fn)` bir transaction açar ve `fn`'e aynı bağlantıya
 * bağlı depoları verir; hata olursa tüm değişiklikler geri alınır.
 * @param {any} havuz mysql2 havuzu
 */
export function depolariOlustur(havuz) {
  return {
    kuralSeti: kuralSetiRepository(havuz),
    admin: adminRepository(havuz),
    /** Hazırlık denetimi için: veritabanı sorgu kabul ediyor mu? */
    async ping() {
      await havuz.query('SELECT 1');
    },
    /**
     * @template T
     * @param {(depolar: { kuralSeti: ReturnType<typeof kuralSetiRepository>, admin: ReturnType<typeof adminRepository> }) => Promise<T>} fn
     * @returns {Promise<T>}
     */
    islem(fn) {
      return islem(havuz, (baglanti) => fn({ kuralSeti: kuralSetiRepository(baglanti), admin: adminRepository(baglanti) }));
    },
  };
}
