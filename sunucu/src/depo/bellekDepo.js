// @ts-check
import { HttpHatasi } from '../ara-katman/hata.js';

/**
 * Testlerde kullanılan bellek içi depo. Decimal alanlar sayı olarak tutulur.
 * @param {any} baslangic kuralSetiSatirlari() biçiminde satırlar
 * @param {{ hataVer?: boolean }} [secenekler] hataVer: erişilemeyen veritabanını taklit eder
 */
export function bellekDepo(baslangic, { hataVer = false } = {}) {
  let veri = structuredClone(baslangic);

  const depo = {
    async kuralSetiSatirlari() {
      if (hataVer) throw new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
      return structuredClone(veri);
    },

    async adminBul(/** @type {string} */ eposta) {
      if (hataVer) throw new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
      const admin = (veri.adminler ?? []).find((/** @type {any} */ a) => a.eposta === eposta);
      return admin ? structuredClone(admin) : null;
    },

    /**
     * Hata olursa değişiklikleri geri alır.
     * @template T
     * @param {(depo: typeof depo) => Promise<T>} fn
     * @returns {Promise<T>}
     */
    async islem(fn) {
      const yedek = structuredClone(veri);
      try {
        return await fn(depo);
      } catch (hata) {
        veri = yedek;
        throw hata;
      }
    },
  };
  return depo;
}
