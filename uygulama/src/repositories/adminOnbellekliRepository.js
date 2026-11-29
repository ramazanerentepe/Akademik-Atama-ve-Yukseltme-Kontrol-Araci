// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Admin deposunu Redis önbelleğiyle sarar. `idIleBul` (her istekte çalışan oturum doğrulaması)
 * önce Redis'e bakar; Redis hatasında loglar ve veritabanına düşer. Oturumu etkileyen yazmalar
 * (şifre değişimi, pasifleştirme/etkinleştirme, ADMIN_SIFRE_SIFIRLA) başarıyla (transaction
 * commit edildikten sonra) bittiğinde anahtar silinir; böylece eski token'lar hemen düşer.
 * Silme başarısız olursa anahtar en çok TTL (60 sn) kadar eski kalabilir.
 * @template {any} D
 * @param {D} admin sarılacak admin deposu
 * @param {ReturnType<typeof import('./adminOturumOnbellegiRepository.js').adminOturumOnbellegiRepository>} onbellek
 * @param {(m: string) => void} [log]
 * @returns {D}
 */
export function adminOnbellekliRepository(admin, onbellek, log = console.error) {
  const depo = /** @type {any} */ (admin);
  /** @param {string} islem @param {any} hata */
  const uyar = (islem, hata) => log(`[onbellek] admin ${islem} başarısız, veritabanına düşülüyor: ${hata?.message ?? hata}`);
  /** @param {number} id */
  const gecersizKil = async (id) => {
    try {
      await onbellek.sil(id);
    } catch (hata) {
      uyar('silme', hata);
    }
  };

  return /** @type {D} */ ({
    ...depo,

    /** @param {number} id */
    async idIleBul(id) {
      try {
        const bulunan = await onbellek.oku(id);
        if (bulunan) return bulunan;
      } catch (hata) {
        uyar('okuma', hata);
      }
      const satir = await depo.idIleBul(id);
      if (satir) {
        try {
          await onbellek.yaz(satir);
        } catch (hata) {
          uyar('yazma', hata);
        }
      }
      return satir;
    },

    /** @param {number} id @param {boolean} aktif */
    async aktifliginiAyarla(id, aktif) {
      try {
        return await depo.aktifliginiAyarla(id, aktif);
      } finally {
        await gecersizKil(id);
      }
    },

    /** @param {number} id @param {string} sifreHash */
    async sifresiniGuncelle(id, sifreHash) {
      try {
        return await depo.sifresiniGuncelle(id, sifreHash);
      } finally {
        await gecersizKil(id);
      }
    },

    /** @param {number} id @param {string} sifreHash */
    async sifirla(id, sifreHash) {
      try {
        return await depo.sifirla(id, sifreHash);
      } finally {
        await gecersizKil(id);
      }
    },
  });
}
