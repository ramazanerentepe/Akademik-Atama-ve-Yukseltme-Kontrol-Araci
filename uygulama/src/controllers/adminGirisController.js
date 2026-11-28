// @ts-check
import { z } from 'zod';
import { asenkron } from '../utils/asenkron.js';

const GIRIS_SEMASI = z.object({
  eposta: z.string().trim().email(),
  sifre: z.string().min(1).max(200),
});

/** @param {{ adminService: ReturnType<typeof import('../services/adminService.js').adminService> }} bagimliliklar */
export function adminGirisController({ adminService }) {
  return {
    giris: asenkron(async (req, res) => {
      const { eposta, sifre } = GIRIS_SEMASI.parse(req.body);
      res.json(await adminService.giris(eposta, sifre));
    }),
  };
}
