// @ts-check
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
