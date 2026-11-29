// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HttpHatasi } from '../utils/HttpHatasi.js';
import { sorgula } from './islem.js';

const bool = (/** @type {any} */ x) => Boolean(x);
const json = (/** @type {any} */ d) => (d === undefined ? undefined : JSON.stringify(d));

/**
 * Kural seti tablolarının SQL katmanı. `db` havuz ya da transaction bağlantısıdır.
 * @param {any} db
 */
export function kuralSetiRepository(db) {
  /** @returns {Promise<any>} */
  async function ilkKuralSeti(kilitle = false) {
    const [ks] = await sorgula(
      db,
      `SELECT id, ad, versiyon, yururluk_tarihi AS yururlukTarihi, guncelleme_tarihi AS guncellenmeTarihi FROM kural_setleri ORDER BY id ASC LIMIT 1${kilitle ? ' FOR UPDATE' : ''}`,
    );
    if (!ks) throw new HttpHatasi(404, 'Kural seti bulunamadı');
    return ks;
  }

  /**
   * Dinamik UPDATE: yalnızca tanımlı (undefined olmayan) alanlar yazılır; kayıt yoksa 404.
   * @param {string} tablo
   * @param {number} id
   * @param {[string, any][]} alanlar [sütun, değer] çiftleri; JSON sütunlar önceden metne çevrilmiş olmalı
   */
  async function guncelle(tablo, id, alanlar) {
    const yazilacak = alanlar.filter(([, d]) => d !== undefined);
    if (yazilacak.length === 0) {
      const [mevcut] = await sorgula(db, `SELECT id FROM ${tablo} WHERE id = ?`, [id]);
      if (!mevcut) throw new HttpHatasi(404, 'Kayıt bulunamadı');
      return;
    }
    const sonuc = await sorgula(
      db,
      `UPDATE ${tablo} SET ${yazilacak.map(([s]) => `${s} = ?`).join(', ')} WHERE id = ?`,
      [...yazilacak.map(([, d]) => d), id],
    );
    if (sonuc.affectedRows === 0) throw new HttpHatasi(404, 'Kayıt bulunamadı');
  }

  return {
    /**
     * İlk kural setini ve bağlı tüm satırları döndürür (servislerin kullandığı satır biçimi).
     * `kilitle` true ise kural seti satırı `SELECT ... FOR UPDATE` ile kilitlenir; transaction içinde
     * okuma-değiştirme-yazma yapan yazarlar sıraya girer. Kilit transaction sonuna kadar sürer.
     * @param {{ kilitle?: boolean }} [secenekler]
     */
    async satirlari({ kilitle = false } = {}) {
      const kuralSeti = await ilkKuralSeti(kilitle);
      const k = [kuralSeti.id];
      const [kategoriler, turler, secenekler, yazarCarpanlari, tavanlar, kosullar, baslicaEserKurallari] = await Promise.all([
        sorgula(db, 'SELECT id, kural_seti_id AS kuralSetiId, kod, ad, sira FROM kategoriler WHERE kural_seti_id = ?', k),
        sorgula(
          db,
          `SELECT id, kural_seti_id AS kuralSetiId, kategori_kod AS kategoriKod, kod, ad, puanlama_yontemi AS puanlamaYontemi,
                  yontem_parametreleri AS yontemParametreleri, aciklama, aktif, sira
             FROM faaliyet_turleri WHERE kural_seti_id = ?`,
          k,
        ),
        sorgula(
          db,
          `SELECT p.id, p.faaliyet_turu_id AS faaliyetTuruId, p.secenek_kodu AS secenekKodu, p.etiket, p.puan, p.sira
             FROM puan_secenekleri p JOIN faaliyet_turleri t ON t.id = p.faaliyet_turu_id WHERE t.kural_seti_id = ?`,
          k,
        ),
        sorgula(
          db,
          `SELECT id, kural_seti_id AS kuralSetiId, yazar_sayisi_min AS yazarSayisiMin, yazar_sayisi_max AS yazarSayisiMax,
                  ilk_isim AS ilkIsim, digerleri
             FROM yazar_carpanlari WHERE kural_seti_id = ?`,
          k,
        ),
        sorgula(db, 'SELECT id, kural_seti_id AS kuralSetiId, tip, kapsam, parametreler, kadro, aciklama FROM tavanlar WHERE kural_seti_id = ?', k),
        sorgula(
          db,
          `SELECT id, kural_seti_id AS kuralSetiId, kadro, temel_alan AS temelAlan, ust_kosul_id AS ustKosulId, madde_no AS maddeNo,
                  sira, tip, aciklama, parametreler, tuketir, referans_toplam AS referansToplam, mesaj_sablonu AS mesajSablonu
             FROM kosullar WHERE kural_seti_id = ?`,
          k,
        ),
        sorgula(
          db,
          `SELECT id, kural_seti_id AS kuralSetiId, temel_alan AS temelAlan, kadro_grubu AS kadroGrubu, secenek_no AS secenekNo,
                  faaliyet_kodlari AS faaliyetKodlari, gerekli_adet AS gerekliAdet, sartlar, aciklama
             FROM baslica_eser_kurallari WHERE kural_seti_id = ?`,
          k,
        ),
      ]);
      /** @type {Map<number, any[]>} */
      const secenekHaritasi = new Map();
      for (const s of secenekler) {
        const liste = secenekHaritasi.get(s.faaliyetTuruId) ?? [];
        liste.push(s);
        secenekHaritasi.set(s.faaliyetTuruId, liste);
      }
      return {
        kuralSeti,
        kategoriler,
        faaliyetTurleri: turler.map((/** @type {any} */ t) => ({
          ...t,
          aktif: bool(t.aktif),
          secenekler: secenekHaritasi.get(t.id) ?? [],
        })),
        yazarCarpanlari,
        tavanlar,
        kosullar: kosullar.map((/** @type {any} */ c) => ({ ...c, tuketir: bool(c.tuketir), referansToplam: bool(c.referansToplam) })),
        baslicaEserKurallari,
      };
    },

    /**
     * @param {number} id
     * @param {{ puan?: number, etiket?: string }} degisiklik
     */
    puanSecenegiGuncelle(id, { puan, etiket }) {
      return guncelle('puan_secenekleri', id, [['puan', puan], ['etiket', etiket]]);
    },

    /**
     * @param {number} id
     * @param {{ yontemParametreleri?: any, aktif?: boolean, aciklama?: string|null }} degisiklik
     */
    faaliyetTuruGuncelle(id, { yontemParametreleri, aktif, aciklama }) {
      return guncelle('faaliyet_turleri', id, [
        ['yontem_parametreleri', json(yontemParametreleri)],
        ['aktif', aktif === undefined ? undefined : aktif ? 1 : 0],
        ['aciklama', aciklama],
      ]);
    },

    /**
     * Tüm Ek-1 tablosunu verilen satırlarla değiştirir (transaction içinde çağrılmalıdır).
     * @param {{ yazarSayisiMin: number, yazarSayisiMax: number|null, ilkIsim: number, digerleri: number|null }[]} satirlar
     */
    async yazarCarpanlariniDegistir(satirlar) {
      const { id } = await ilkKuralSeti();
      await sorgula(db, 'DELETE FROM yazar_carpanlari WHERE kural_seti_id = ?', [id]);
      if (satirlar.length === 0) return;
      await sorgula(
        db,
        `INSERT INTO yazar_carpanlari (kural_seti_id, yazar_sayisi_min, yazar_sayisi_max, ilk_isim, digerleri) VALUES ${satirlar
          .map(() => '(?, ?, ?, ?, ?)')
          .join(', ')}`,
        satirlar.flatMap((s) => [id, s.yazarSayisiMin, s.yazarSayisiMax, s.ilkIsim, s.digerleri]),
      );
    },

    /**
     * @param {number} id
     * @param {{ parametreler?: any }} degisiklik
     */
    tavanGuncelle(id, { parametreler }) {
      return guncelle('tavanlar', id, [['parametreler', json(parametreler)]]);
    },

    /**
     * @param {number} id
     * @param {{ parametreler?: any, mesajSablonu?: string, aciklama?: string }} degisiklik
     */
    kosulGuncelle(id, { parametreler, mesajSablonu, aciklama }) {
      return guncelle('kosullar', id, [
        ['parametreler', json(parametreler)],
        ['mesaj_sablonu', mesajSablonu],
        ['aciklama', aciklama],
      ]);
    },

    /** Kural setinin `guncelleme_tarihi` alanını şimdiye çeker. */
    async dokun() {
      const { id } = await ilkKuralSeti();
      await sorgula(db, 'UPDATE kural_setleri SET guncelleme_tarihi = ? WHERE id = ?', [new Date(), id]);
    },
  };
}
