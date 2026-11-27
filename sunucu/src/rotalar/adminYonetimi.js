// @ts-check
import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { adminKimlik } from '../ara-katman/adminKimlik.js';
import { HttpHatasi } from '../ara-katman/hata.js';
import { sifreHatasi } from '../servisler/sifreKurali.js';
import { oturumTokeniUret } from '../servisler/oturumToken.js';

const BCRYPT_MALIYETI = 10;

const YENI_ADMIN_SEMASI = z
  .object({
    adSoyad: z.string().trim().min(1).max(120),
    eposta: z.string().trim().toLowerCase().email().max(160),
    sifre: z.string(),
  })
  .strict();

const AKTIFLIK_SEMASI = z.object({ aktif: z.boolean() }).strict();

const SIFRE_DEGISTIR_SEMASI = z
  .object({
    mevcutSifre: z.string().min(1).max(200),
    yeniSifre: z.string(),
  })
  .strict();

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
 * Denetim günlüğü: tek satır, gizli değer içermez.
 * @param {string} yapan
 * @param {string} islem
 * @param {string} hedef
 */
const gunluk = (yapan, islem, hedef) => console.info(`[admin] ${yapan} admin ${islem}: ${hedef}`);

/**
 * Admin yönetimi uçları; hepsi `adminKimlik` arkasındadır.
 * @param {{ depo: any, ayarlar: { jwtGizli: string, jwtSure: string }, sifreSinirlayici?: import('express').RequestHandler }} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminYonetimiRotasi({ depo, ayarlar, sifreSinirlayici = (_req, _res, next) => next() }) {
  const router = Router();
  const koruma = adminKimlik(ayarlar, depo);

  /** @param {(req: any, res: import('express').Response) => Promise<void>} is */
  const sar = (is) => async (/** @type {any} */ req, /** @type {any} */ res, /** @type {any} */ next) => {
    try {
      await is(req, res);
    } catch (hata) {
      next(hata);
    }
  };

  router.get('/admin/ben', koruma, sar(async (req, res) => {
    const admin = await depo.adminKimlikBilgisi(req.admin.id);
    res.json({ id: admin.id, adSoyad: admin.adSoyad, eposta: admin.eposta });
  }));

  router.get('/admin/adminler', koruma, sar(async (req, res) => {
    res.json((await depo.adminleriListele()).map(guvenli));
  }));

  router.post('/admin/adminler', koruma, sar(async (req, res) => {
    const { adSoyad, eposta, sifre } = YENI_ADMIN_SEMASI.parse(req.body);
    const ihlal = sifreHatasi(sifre, eposta);
    if (ihlal) throw new HttpHatasi(400, ihlal);
    if (await depo.adminBul(eposta)) throw new HttpHatasi(409, 'Bu e-posta ile kayıtlı bir admin zaten var');
    const sifreHash = await bcrypt.hash(sifre, BCRYPT_MALIYETI);
    const admin = await depo.adminOlustur({ adSoyad, eposta, sifreHash });
    gunluk(req.admin.eposta, 'ekledi', eposta);
    res.status(201).json(guvenli(admin));
  }));

  router.patch('/admin/adminler/:id', koruma, sar(async (req, res) => {
    if (!/^[0-9]{1,9}$/.test(req.params.id) || Number(req.params.id) < 1) {
      throw new HttpHatasi(400, 'Geçersiz admin kimliği');
    }
    const id = Number(req.params.id);
    const { aktif } = AKTIFLIK_SEMASI.parse(req.body);
    if (!aktif && id === req.admin.id) throw new HttpHatasi(400, 'Kendi hesabınızı pasifleştiremezsiniz');
    const admin = await depo.adminAktifliginiAyarla(id, aktif);
    gunluk(req.admin.eposta, aktif ? 'etkinleştirdi' : 'pasifleştirdi', admin.eposta);
    res.json(guvenli(admin));
  }));

  router.post('/admin/sifre', koruma, sifreSinirlayici, sar(async (req, res) => {
    const { mevcutSifre, yeniSifre } = SIFRE_DEGISTIR_SEMASI.parse(req.body);
    const admin = await depo.adminKimlikBilgisi(req.admin.id);
    if (!admin || !(await bcrypt.compare(mevcutSifre, admin.sifreHash))) {
      throw new HttpHatasi(400, 'Mevcut şifre hatalı');
    }
    const ihlal = sifreHatasi(yeniSifre, admin.eposta);
    if (ihlal) throw new HttpHatasi(400, ihlal);
    if (yeniSifre === mevcutSifre) throw new HttpHatasi(400, 'Yeni şifre mevcut şifreyle aynı olamaz');
    const oturumSurumu = await depo.adminSifresiniGuncelle(admin.id, await bcrypt.hash(yeniSifre, BCRYPT_MALIYETI));
    gunluk(admin.eposta, 'şifresini değiştirdi', admin.eposta);
    res.json({ token: oturumTokeniUret(ayarlar, { id: admin.id, eposta: admin.eposta, oturumSurumu }) });
  }));

  return router;
}
