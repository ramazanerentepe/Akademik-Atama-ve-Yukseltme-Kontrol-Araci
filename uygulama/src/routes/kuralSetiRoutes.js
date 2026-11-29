// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Router } from 'express';
import { kuralSetiController } from '../controllers/kuralSetiController.js';

/**
 * Herkese açık kural seti ucu.
 * @param {Parameters<typeof kuralSetiController>[0]} bagimliliklar
 * @returns {import('express').Router}
 */
export function kuralSetiRoutes(bagimliliklar) {
  const router = Router();
  router.get('/kural-seti', kuralSetiController(bagimliliklar).oku);
  return router;
}
