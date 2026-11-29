// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { adminKimlik } from '../middleware/adminKimlik.js';

/**
 * Katsayı düzenleme uçları; hepsi `adminKimlik` arkasındadır.
 * @param {Parameters<typeof adminController>[0] & { depolar: any, ayarlar: { jwtGizli: string } }} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminRoutes({ depolar, ayarlar, kuralSetiService }) {
  const router = Router();
  router.use('/admin', adminKimlik(ayarlar, depolar.admin));
  const denetleyici = adminController({ kuralSetiService });

  router.get('/admin/kural-seti', denetleyici.kuralSeti);
  router.patch('/admin/puan-secenekleri/:id', denetleyici.puanSecenegiGuncelle);
  router.patch('/admin/faaliyet-turleri/:id', denetleyici.faaliyetTuruGuncelle);
  router.put('/admin/yazar-carpanlari', denetleyici.yazarCarpanlariniDegistir);
  router.patch('/admin/tavanlar/:id', denetleyici.tavanGuncelle);
  router.patch('/admin/kosullar/:id', denetleyici.kosulGuncelle);

  return router;
}
