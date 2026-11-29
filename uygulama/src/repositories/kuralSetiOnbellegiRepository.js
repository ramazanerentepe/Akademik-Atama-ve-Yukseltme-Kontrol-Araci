// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

export const KURAL_SETI_ANAHTARI = 'kural-seti:v1';
export const KURAL_SETI_TTL_SN = 10 * 60;

/**
 * Herkese açık kural setinin Redis önbelleği (tek anahtar, JSON). Hata yutulmaz; çağıran
 * (servis) Redis hatasında veritabanına düşer.
 * @param {{ get: (k: string) => Promise<string | null>, set: (k: string, v: string, o: { EX: number }) => Promise<any>, del: (k: string) => Promise<any> }} redis
 * @param {{ ttlSn?: number }} [secenekler]
 */
export function kuralSetiOnbellegiRepository(redis, { ttlSn = KURAL_SETI_TTL_SN } = {}) {
  return {
    /** @returns {Promise<Object<string, any> | null>} */
    async oku() {
      const metin = await redis.get(KURAL_SETI_ANAHTARI);
      return metin === null ? null : JSON.parse(metin);
    },

    /** @param {Object<string, any>} json */
    async yaz(json) {
      await redis.set(KURAL_SETI_ANAHTARI, JSON.stringify(json), { EX: ttlSn });
    },

    async sil() {
      await redis.del(KURAL_SETI_ANAHTARI);
    },
  };
}
