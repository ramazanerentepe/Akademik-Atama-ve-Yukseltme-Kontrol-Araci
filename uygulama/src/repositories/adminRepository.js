// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HttpHatasi } from '../utils/HttpHatasi.js';
import { islem, sorgula } from './islem.js';

const EPOSTA_VAR = 'Bu e-posta ile kayıtlı bir admin zaten var';
const SON_ADMIN = 'Son aktif admin pasifleştirilemez';
const OZET_SUTUNLARI = 'id, ad_soyad AS adSoyad, eposta, aktif, olusturma_tarihi AS olusturmaTarihi';
const KIMLIK_SUTUNLARI = 'id, ad_soyad AS adSoyad, eposta, sifre_hash AS sifreHash, aktif, oturum_surumu AS oturumSurumu';

/** @typedef {{ id: number, adSoyad: string, eposta: string, aktif: boolean, olusturmaTarihi: Date }} AdminOzeti */

/** @param {any} satir */
const mantiksal = (satir) => (satir ? { ...satir, aktif: Boolean(satir.aktif) } : null);

/**
 * Admin hesapları için SQL katmanı. `db` havuz ya da transaction bağlantısıdır.
 * @param {any} db
 */
export function adminRepository(db) {
  /**
   * @param {number} id
   * @returns {Promise<AdminOzeti | null>}
   */
  async function ozetBul(id) {
    const [satir] = await sorgula(db, `SELECT ${OZET_SUTUNLARI} FROM adminler WHERE id = ?`, [id]);
    return mantiksal(satir);
  }

  return {
    /**
     * @param {string} eposta küçük harfe çevrilmiş e-posta
     * @returns {Promise<{ id: number, adSoyad: string, eposta: string, sifreHash: string, aktif: boolean, oturumSurumu: number } | null>}
     */
    async epostaIleBul(eposta) {
      const [satir] = await sorgula(db, `SELECT ${KIMLIK_SUTUNLARI} FROM adminler WHERE eposta = ?`, [eposta]);
      return mantiksal(satir);
    },

    /**
     * Oturum doğrulaması için: admin silinmiş ya da pasifleşmiş olabilir.
     * @param {number} id
     * @returns {Promise<{ id: number, eposta: string, aktif: boolean, oturumSurumu: number } | null>}
     */
    async idIleBul(id) {
      const [satir] = await sorgula(db, 'SELECT id, eposta, aktif, oturum_surumu AS oturumSurumu FROM adminler WHERE id = ?', [id]);
      return mantiksal(satir);
    },

    /**
     * Şifre doğrulaması için: özet yalnızca bu metotla okunur.
     * @param {number} id
     */
    async kimlikBilgisi(id) {
      const [satir] = await sorgula(db, `SELECT ${KIMLIK_SUTUNLARI} FROM adminler WHERE id = ?`, [id]);
      return mantiksal(satir);
    },

    /** @returns {Promise<AdminOzeti[]>} id'ye göre sıralı; özet ve oturum sürümü dönmez */
    async listele() {
      return (await sorgula(db, `SELECT ${OZET_SUTUNLARI} FROM adminler ORDER BY id ASC`)).map(mantiksal);
    },

    /**
     * @param {{ adSoyad: string, eposta: string, sifreHash: string }} veri
     * @returns {Promise<AdminOzeti>}
     * @throws {HttpHatasi} aynı e-posta varsa 409
     */
    async olustur({ adSoyad, eposta, sifreHash }) {
      let sonuc;
      try {
        sonuc = await sorgula(db, 'INSERT INTO adminler (ad_soyad, eposta, sifre_hash) VALUES (?, ?, ?)', [adSoyad, eposta, sifreHash]);
      } catch (hata) {
        if (/** @type {any} */ (hata)?.code === 'ER_DUP_ENTRY') throw new HttpHatasi(409, EPOSTA_VAR);
        throw hata;
      }
      return /** @type {AdminOzeti} */ (await ozetBul(sonuc.insertId));
    },

    /**
     * Admini etkinleştirir ya da pasifleştirir. Pasifleştirmede oturum sürümü artar.
     * Son aktif admin pasifleştirilemez: aktif satırlar `FOR UPDATE` ile kilitlenir, böylece iki
     * eşzamanlı pasifleştirme sıraya girer ve sayım her zaman güncel kalır.
     * @param {number} id
     * @param {boolean} aktif
     * @returns {Promise<AdminOzeti>}
     * @throws {HttpHatasi} 404 admin yok; 400 son aktif admin
     */
    aktifliginiAyarla(id, aktif) {
      return islem(db, async (baglanti) => {
        const kilitli = await sorgula(baglanti, 'SELECT id FROM adminler WHERE aktif = 1 FOR UPDATE');
        const [hedef] = await sorgula(baglanti, `SELECT ${OZET_SUTUNLARI} FROM adminler WHERE id = ?`, [id]);
        if (!hedef) throw new HttpHatasi(404, 'Admin bulunamadı');
        if (Boolean(hedef.aktif) === aktif) return mantiksal(hedef);
        if (!aktif && kilitli.length <= 1) throw new HttpHatasi(400, SON_ADMIN);
        await sorgula(
          baglanti,
          aktif
            ? 'UPDATE adminler SET aktif = 1 WHERE id = ?'
            : 'UPDATE adminler SET aktif = 0, oturum_surumu = oturum_surumu + 1 WHERE id = ?',
          [id],
        );
        const [guncel] = await sorgula(baglanti, `SELECT ${OZET_SUTUNLARI} FROM adminler WHERE id = ?`, [id]);
        return mantiksal(guncel);
      });
    },

    /**
     * Şifre özetini yazar ve oturum sürümünü artırır (eski belirteçler düşer).
     * @param {number} id
     * @param {string} sifreHash
     * @returns {Promise<number>} yeni oturum sürümü
     */
    sifresiniGuncelle(id, sifreHash) {
      return islem(db, async (baglanti) => {
        const sonuc = await sorgula(
          baglanti,
          'UPDATE adminler SET sifre_hash = ?, oturum_surumu = oturum_surumu + 1 WHERE id = ?',
          [sifreHash, id],
        );
        if (sonuc.affectedRows === 0) throw new HttpHatasi(404, 'Kayıt bulunamadı');
        const [{ oturumSurumu }] = await sorgula(baglanti, 'SELECT oturum_surumu AS oturumSurumu FROM adminler WHERE id = ?', [id]);
        return oturumSurumu;
      });
    },

    /**
     * ADMIN_SIFRE_SIFIRLA: şifreyi yazar, hesabı etkinleştirir, oturum sürümünü artırır.
     * @param {number} id
     * @param {string} sifreHash
     */
    async sifirla(id, sifreHash) {
      const sonuc = await sorgula(
        db,
        'UPDATE adminler SET sifre_hash = ?, aktif = 1, oturum_surumu = oturum_surumu + 1 WHERE id = ?',
        [sifreHash, id],
      );
      if (sonuc.affectedRows === 0) throw new HttpHatasi(404, 'Kayıt bulunamadı');
    },
  };
}
