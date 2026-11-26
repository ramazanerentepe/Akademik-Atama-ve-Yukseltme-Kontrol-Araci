// @ts-check
import express from 'express';
import { HttpHatasi, hataYakalayici } from './ara-katman/hata.js';
import { kuralSetiRotasi } from './rotalar/kuralSeti.js';
import { adminGirisRotasi } from './rotalar/adminGiris.js';
import { adminRotasi } from './rotalar/admin.js';

/**
 * Express uygulamasını kurar. listen() çağrılmaz; sunucu.js başlatır.
 * @param {{ depo: any, ayarlar: ReturnType<typeof import('./ayarlar.js').ayarlariOku> }} bagimliliklar
 * @returns {import('express').Express}
 */
export function uygulamaOlustur({ depo, ayarlar }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/saglik', (req, res) => {
    res.json({ durum: 'ok' });
  });

  app.use('/api', kuralSetiRotasi({ depo }));
  app.use('/api', adminGirisRotasi({ depo, ayarlar }));
  app.use('/api', adminRotasi({ depo, ayarlar }));

  // Diğer rotalar sonraki görevlerde buraya eklenir.

  app.use('/api', (req, res, next) => {
    next(new HttpHatasi(404, 'Bulunamadı'));
  });

  app.use(hataYakalayici);
  return app;
}
