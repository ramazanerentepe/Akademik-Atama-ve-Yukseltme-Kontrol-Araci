// @ts-check
import { Router } from 'express';
import { saglikController } from '../controllers/saglikController.js';

/** @returns {import('express').Router} */
export function saglikRoutes() {
  const router = Router();
  const denetleyici = saglikController();
  router.get('/saglik', denetleyici.durum);
  return router;
}
