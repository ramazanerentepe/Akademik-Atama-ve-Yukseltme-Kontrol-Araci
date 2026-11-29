// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Router } from 'express';
import { saglikController } from '../controllers/saglikController.js';
import { asenkron } from '../utils/asenkron.js';

/**
 * @param {Parameters<typeof saglikController>[0]} [bagimliliklar]
 * @returns {import('express').Router}
 */
export function saglikRoutes(bagimliliklar) {
  const router = Router();
  const denetleyici = saglikController(bagimliliklar);
  router.get('/saglik', denetleyici.durum);
  router.get('/saglik/hazir', asenkron(denetleyici.hazir));
  return router;
}
