// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { HttpHatasi } from '../../src/utils/HttpHatasi.js';

const BULUNAMADI = () => new HttpHatasi(404, 'Kayıt bulunamadı');
const ULASILAMIYOR = () => new HttpHatasi(503, 'Veritabanına ulaşılamıyor');

/**
 * @param {any[]} dizi
 * @param {number} id
 */
function bul(dizi, id) {
  const satir = dizi.find((s) => s.id === id);
  if (!satir) throw BULUNAMADI();
  return satir;
}

/** @param {any} a */
function adminOzeti(a) {
  return { id: a.id, adSoyad: a.adSoyad, eposta: a.eposta, aktif: a.aktif, olusturmaTarihi: a.olusturmaTarihi ?? new Date(0) };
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
 * Testlerde kullanılan bellek içi repository takımı ({ kuralSeti, admin, islem }); gerçek
 * repository'lerle aynı yöntemleri sunar. Ondalık alanlar sayı olarak tutulur.
 * @param {any} baslangic kural seti satırları (+ adminler)
 * @param {{ hataVer?: boolean }} [secenekler] hataVer: erişilemeyen veritabanını taklit eder
 */
export function bellekDepolar(baslangic, { hataVer = false } = {}) {
  let veri = structuredClone(baslangic);
  const kontrol = () => {
    if (hataVer) throw ULASILAMIYOR();
  };

  const kuralSeti = {
    async satirlari() {
      kontrol();
      return structuredClone(veri);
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

    async dokun() {
      veri.kuralSeti.guncellenmeTarihi = new Date();
    },
  };

  const admin = {
    async epostaIleBul(/** @type {string} */ eposta) {
      kontrol();
      const a = (veri.adminler ?? []).find((/** @type {any} */ x) => x.eposta === eposta);
      return a ? { ...structuredClone(a), oturumSurumu: a.oturumSurumu ?? 0 } : null;
    },

    async idIleBul(/** @type {number} */ id) {
      kontrol();
      const a = (veri.adminler ?? []).find((/** @type {any} */ x) => x.id === id);
      return a ? { id: a.id, eposta: a.eposta, aktif: a.aktif, oturumSurumu: a.oturumSurumu ?? 0 } : null;
    },

    async kimlikBilgisi(/** @type {number} */ id) {
      kontrol();
      const a = (veri.adminler ?? []).find((/** @type {any} */ x) => x.id === id);
      return a ? { ...structuredClone(a), oturumSurumu: a.oturumSurumu ?? 0 } : null;
    },

    async listele() {
      kontrol();
      return [...(veri.adminler ?? [])].sort((a, b) => a.id - b.id).map(adminOzeti);
    },

    async olustur(/** @type {{ adSoyad: string, eposta: string, sifreHash: string }} */ { adSoyad, eposta, sifreHash }) {
      kontrol();
      veri.adminler ??= [];
      if (veri.adminler.some((/** @type {any} */ a) => a.eposta === eposta)) {
        throw new HttpHatasi(409, 'Bu e-posta ile kayıtlı bir admin zaten var');
      }
      const yeni = {
        id: Math.max(0, ...veri.adminler.map((/** @type {any} */ a) => a.id)) + 1,
        adSoyad,
        eposta,
        sifreHash,
        aktif: true,
        oturumSurumu: 0,
        olusturmaTarihi: new Date(),
      };
      veri.adminler.push(yeni);
      return adminOzeti(yeni);
    },

    async aktifliginiAyarla(/** @type {number} */ id, /** @type {boolean} */ aktif) {
      kontrol();
      const adminler = veri.adminler ?? [];
      const hedef = adminler.find((/** @type {any} */ a) => a.id === id);
      if (!hedef) throw new HttpHatasi(404, 'Admin bulunamadı');
      if (hedef.aktif === aktif) return adminOzeti(hedef);
      if (!aktif && adminler.filter((/** @type {any} */ a) => a.aktif).length <= 1) {
        throw new HttpHatasi(400, 'Son aktif admin pasifleştirilemez');
      }
      hedef.aktif = aktif;
      if (!aktif) hedef.oturumSurumu = (hedef.oturumSurumu ?? 0) + 1;
      return adminOzeti(hedef);
    },

    async sifresiniGuncelle(/** @type {number} */ id, /** @type {string} */ sifreHash) {
      kontrol();
      const hedef = (veri.adminler ?? []).find((/** @type {any} */ a) => a.id === id);
      if (!hedef) throw BULUNAMADI();
      hedef.sifreHash = sifreHash;
      hedef.oturumSurumu = (hedef.oturumSurumu ?? 0) + 1;
      return hedef.oturumSurumu;
    },

    async sifirla(/** @type {number} */ id, /** @type {string} */ sifreHash) {
      kontrol();
      const hedef = (veri.adminler ?? []).find((/** @type {any} */ a) => a.id === id);
      if (!hedef) throw BULUNAMADI();
      hedef.sifreHash = sifreHash;
      hedef.aktif = true;
      hedef.oturumSurumu = (hedef.oturumSurumu ?? 0) + 1;
    },
  };

  const depolar = {
    kuralSeti,
    admin,
    /**
     * Hata olursa değişiklikleri geri alır.
     * @template T
     * @param {(depolar: { kuralSeti: typeof kuralSeti, admin: typeof admin }) => Promise<T>} fn
     * @returns {Promise<T>}
     */
    async islem(fn) {
      const yedek = structuredClone(veri);
      try {
        return await fn({ kuralSeti, admin });
      } catch (hata) {
        veri = yedek;
        throw hata;
      }
    },
  };
  return depolar;
}
