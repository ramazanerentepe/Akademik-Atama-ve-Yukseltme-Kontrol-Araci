// @ts-check
import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { HttpHatasi } from '../ara-katman/hata.js';
import { oturumTokeniUret } from '../servisler/oturumToken.js';

const GIRIS_SEMASI = z.object({
  eposta: z.string().trim().email(),
  sifre: z.string().min(1).max(200),
});

// Admin bulunamadığında da bir karşılaştırma yapılır; süre farkından kullanıcı sezilemesin.
const SAHTE_HASH = '$2a$10$JGa3sMdXqm.9AMIBvBXj4eOBUg8K.kaY4geU/a5QWXJGsYs99eX/O';

/**
 * Herkese açık admin giriş ucu.
 * @param {{ depo: any, ayarlar: { jwtGizli: string, jwtSure: string } }} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminGirisRotasi({ depo, ayarlar }) {
  const router = Router();
  router.post('/admin/giris', async (req, res, next) => {
    try {
      const { eposta, sifre } = GIRIS_SEMASI.parse(req.body);
      const admin = await depo.adminBul(String(eposta).trim().toLowerCase());
      const dogru = await bcrypt.compare(sifre, admin?.sifreHash ?? SAHTE_HASH);
      if (!admin || !admin.aktif || !dogru) {
        throw new HttpHatasi(401, 'E-posta veya şifre hatalı');
      }
      res.json({ token: oturumTokeniUret(ayarlar, admin) });
    } catch (hata) {
      next(hata);
    }
  });
  return router;
}
