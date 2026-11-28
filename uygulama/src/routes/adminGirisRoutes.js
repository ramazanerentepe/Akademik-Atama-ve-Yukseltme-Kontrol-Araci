// @ts-check
import { Router } from 'express';
import { adminGirisController } from '../controllers/adminGirisController.js';

/**
 * Herkese açık admin giriş ucu.
 * @param {Parameters<typeof adminGirisController>[0]} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminGirisRoutes(bagimliliklar) {
  const router = Router();
  router.post('/admin/giris', adminGirisController(bagimliliklar).giris);
  return router;
}
