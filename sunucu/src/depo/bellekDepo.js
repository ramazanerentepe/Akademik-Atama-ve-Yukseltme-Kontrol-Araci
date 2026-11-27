// @ts-check
import { HttpHatasi } from '../ara-katman/hata.js';

const BULUNAMADI = () => new HttpHatasi(404, 'Kayıt bulunamadı');

/**
 * @param {any[]} dizi
 * @param {number} id
 */
function bul(dizi, id) {
  const satir = dizi.find((s) => s.id === id);
  if (!satir) throw BULUNAMADI();
  return satir;
}

/**
 * Yalnızca tanımlı alanları yazar.
 * @param {any} satir
 * @param {Object<string, any>} degisiklik
 */
function uygula(satir, degisiklik) {
  for (const [alan, deger] of Object.entries(degisiklik)) {
    if (deger !== undefined) satir[alan] = structuredClone(deger);
  }
}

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
      return admin ? { ...structuredClone(admin), oturumSurumu: admin.oturumSurumu ?? 0 } : null;
    },

    async adminIdIleBul(/** @type {number} */ id) {
      if (hataVer) throw new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
      const admin = (veri.adminler ?? []).find((/** @type {any} */ a) => a.id === id);
      return admin
        ? { id: admin.id, eposta: admin.eposta, aktif: admin.aktif, oturumSurumu: admin.oturumSurumu ?? 0 }
        : null;
    },

    async puanSecenegiGuncelle(/** @type {number} */ id, /** @type {{ puan?: number, etiket?: string }} */ degisiklik) {
      const secenek = veri.faaliyetTurleri.flatMap((/** @type {any} */ t) => t.secenekler ?? []).find((/** @type {any} */ s) => s.id === id);
      if (!secenek) throw BULUNAMADI();
      uygula(secenek, degisiklik);
    },

    async faaliyetTuruGuncelle(/** @type {number} */ id, /** @type {{ yontemParametreleri?: any, aktif?: boolean, aciklama?: string|null }} */ degisiklik) {
      uygula(bul(veri.faaliyetTurleri, id), degisiklik);
    },

    /** @param {any[]} satirlar */
    async yazarCarpanlariniDegistir(satirlar) {
      let sonrakiId = Math.max(0, ...veri.yazarCarpanlari.map((/** @type {any} */ c) => c.id)) + 1;
      veri.yazarCarpanlari = satirlar.map((s) => ({ id: sonrakiId++, kuralSetiId: veri.kuralSeti.id, ...s }));
    },

    async tavanGuncelle(/** @type {number} */ id, /** @type {{ parametreler?: any }} */ degisiklik) {
      uygula(bul(veri.tavanlar, id), degisiklik);
    },

    async kosulGuncelle(/** @type {number} */ id, /** @type {{ parametreler?: any, mesajSablonu?: string, aciklama?: string }} */ degisiklik) {
      uygula(bul(veri.kosullar, id), degisiklik);
    },

    async kuralSetiDokun() {
      veri.kuralSeti.guncellenmeTarihi = new Date();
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
