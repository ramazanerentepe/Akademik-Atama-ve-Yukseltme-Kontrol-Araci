// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

export const ADMIN_ONBELLEK_TTL_SN = 60;

/** @param {number} id */
export const adminAnahtari = (id) => `admin:${id}`;

/** @typedef {{ id: number, eposta: string, aktif: boolean, oturumSurumu: number }} AdminOturumu */

/**
 * Admin oturum doğrulaması için Redis önbelleği (`admin:<id>`, kısa ömürlü). Şifre özeti burada
 * tutulmaz; yalnızca doğrulamada gereken alanlar yazılır.
 * @param {{ get: (k: string) => Promise<string | null>, set: (k: string, v: string, o: { EX: number }) => Promise<any>, del: (k: string) => Promise<any> }} redis
 * @param {{ ttlSn?: number }} [secenekler]
 */
export function adminOturumOnbellegiRepository(redis, { ttlSn = ADMIN_ONBELLEK_TTL_SN } = {}) {
  return {
    /**
     * @param {number} id
     * @returns {Promise<AdminOturumu | null>}
     */
    async oku(id) {
      const metin = await redis.get(adminAnahtari(id));
      return metin === null ? null : JSON.parse(metin);
    },

    /** @param {AdminOturumu} admin */
    async yaz({ id, eposta, aktif, oturumSurumu }) {
      await redis.set(adminAnahtari(id), JSON.stringify({ id, eposta, aktif, oturumSurumu }), { EX: ttlSn });
    },

    /** @param {number} id */
    async sil(id) {
      await redis.del(adminAnahtari(id));
    },
  };
}
