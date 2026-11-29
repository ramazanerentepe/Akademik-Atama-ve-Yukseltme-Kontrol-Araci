// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import bcrypt from 'bcryptjs';
import { HttpHatasi } from '../utils/HttpHatasi.js';
import { sifreHatasi } from './sifreKurali.js';
import { oturumTokeniUret } from './oturumToken.js';

const BCRYPT_MALIYETI = 10;

// Admin bulunamadığında da bir karşılaştırma yapılır; süre farkından kullanıcı sezilemesin.
const SAHTE_HASH = '$2a$10$JGa3sMdXqm.9AMIBvBXj4eOBUg8K.kaY4geU/a5QWXJGsYs99eX/O';

/**
 * Denetim günlüğü: tek satır, gizli değer içermez.
 * @param {string} yapan
 * @param {string} islem
 * @param {string} hedef
 */
const gunluk = (yapan, islem, hedef) => console.info(`[admin] ${yapan} admin ${islem}: ${hedef}`);

/**
 * Yanıtlarda yalnızca bu alanlar bulunur; şifre özeti ve oturum sürümü asla dönmez.
 * @param {any} a
 */
const guvenli = (a) => ({
  id: a.id,
  adSoyad: a.adSoyad,
  eposta: a.eposta,
  aktif: a.aktif,
  olusturmaTarihi: a.olusturmaTarihi,
});

/**
 * Admin girişi, oturum ve hesap yönetimi iş kuralları.
 * @param {{ depolar: any, ayarlar: { jwtGizli: string, jwtSure: string } }} bagimliliklar
 */
export function adminService({ depolar, ayarlar }) {
  const depo = () => depolar.admin;

  return {
    /**
     * @param {string} eposta
     * @param {string} sifre
     * @returns {Promise<{ token: string }>}
     */
    async giris(eposta, sifre) {
      const admin = await depo().epostaIleBul(String(eposta).trim().toLowerCase());
      const dogru = await bcrypt.compare(sifre, admin?.sifreHash ?? SAHTE_HASH);
      if (!admin || !admin.aktif || !dogru) {
        throw new HttpHatasi(401, 'E-posta veya şifre hatalı');
      }
      return { token: oturumTokeniUret(ayarlar, admin) };
    },

    /** @param {number} id */
    async ben(id) {
      const admin = await depo().kimlikBilgisi(id);
      return { id: admin.id, adSoyad: admin.adSoyad, eposta: admin.eposta };
    },

    async listele() {
      return (await depo().listele()).map(guvenli);
    },

    /**
     * @param {string} yapan işlemi yapan adminin e-postası (denetim günlüğü için)
     * @param {{ adSoyad: string, eposta: string, sifre: string }} yeni
     */
    async ekle(yapan, { adSoyad, eposta, sifre }) {
      const ihlal = sifreHatasi(sifre, eposta);
      if (ihlal) throw new HttpHatasi(400, ihlal);
      if (await depo().epostaIleBul(eposta)) throw new HttpHatasi(409, 'Bu e-posta ile kayıtlı bir admin zaten var');
      const sifreHash = await bcrypt.hash(sifre, BCRYPT_MALIYETI);
      const admin = await depo().olustur({ adSoyad, eposta, sifreHash });
      gunluk(yapan, 'ekledi', eposta);
      return guvenli(admin);
    },

    /**
     * @param {{ id: number, eposta: string }} yapan
     * @param {number} id hedef admin
     * @param {boolean} aktif
     */
    async aktifligiAyarla(yapan, id, aktif) {
      if (!aktif && id === yapan.id) throw new HttpHatasi(400, 'Kendi hesabınızı pasifleştiremezsiniz');
      const admin = await depo().aktifliginiAyarla(id, aktif);
      gunluk(yapan.eposta, aktif ? 'etkinleştirdi' : 'pasifleştirdi', admin.eposta);
      return guvenli(admin);
    },

    /**
     * @param {number} id oturumdaki admin
     * @param {string} mevcutSifre
     * @param {string} yeniSifre
     * @returns {Promise<{ token: string }>}
     */
    async sifreDegistir(id, mevcutSifre, yeniSifre) {
      const admin = await depo().kimlikBilgisi(id);
      if (!admin || !(await bcrypt.compare(mevcutSifre, admin.sifreHash))) {
        throw new HttpHatasi(400, 'Mevcut şifre hatalı');
      }
      const ihlal = sifreHatasi(yeniSifre, admin.eposta);
      if (ihlal) throw new HttpHatasi(400, ihlal);
      if (yeniSifre === mevcutSifre) throw new HttpHatasi(400, 'Yeni şifre mevcut şifreyle aynı olamaz');
      const oturumSurumu = await depo().sifresiniGuncelle(admin.id, await bcrypt.hash(yeniSifre, BCRYPT_MALIYETI));
      gunluk(admin.eposta, 'şifresini değiştirdi', admin.eposta);
      return { token: oturumTokeniUret(ayarlar, { id: admin.id, eposta: admin.eposta, oturumSurumu }) };
    },
  };
}
