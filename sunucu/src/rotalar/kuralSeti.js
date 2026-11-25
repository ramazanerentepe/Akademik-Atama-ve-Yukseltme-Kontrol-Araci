// @ts-check
import { Router } from 'express';
import { kuralSetiJsonu } from '../servisler/kuralSetiDonusturucu.js';

/**
 * Herkese açık kural seti ucu.
 * @param {{ depo: any }} bagimliliklar
 * @returns {import('express').Router}
 */
export function kuralSetiRotasi({ depo }) {
  const router = Router();
  router.get('/kural-seti', async (req, res, next) => {
    try {
      res.json(kuralSetiJsonu(await depo.kuralSetiSatirlari()));
    } catch (hata) {
      next(hata);
    }
  });
  return router;
}
