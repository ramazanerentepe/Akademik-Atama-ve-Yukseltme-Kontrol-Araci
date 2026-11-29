// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Router } from 'express';
import { adminYonetimiController } from '../controllers/adminYonetimiController.js';
import { adminKimlik } from '../middleware/adminKimlik.js';

/**
 * Admin yönetimi uçları; hepsi `adminKimlik` arkasındadır.
 * @param {Parameters<typeof adminYonetimiController>[0] & {
 *   depolar: any, ayarlar: { jwtGizli: string }, sifreSinirlayici?: import('express').RequestHandler
 * }} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminYonetimiRoutes({ depolar, ayarlar, adminService, sifreSinirlayici = (_req, _res, next) => next() }) {
  const router = Router();
  const koruma = adminKimlik(ayarlar, depolar.admin);
  const denetleyici = adminYonetimiController({ adminService });

  router.get('/admin/ben', koruma, denetleyici.ben);
  router.get('/admin/adminler', koruma, denetleyici.listele);
  router.post('/admin/adminler', koruma, denetleyici.ekle);
  router.patch('/admin/adminler/:id', koruma, denetleyici.aktiflikAyarla);
  router.post('/admin/sifre', koruma, sifreSinirlayici, denetleyici.sifreDegistir);

  return router;
}
