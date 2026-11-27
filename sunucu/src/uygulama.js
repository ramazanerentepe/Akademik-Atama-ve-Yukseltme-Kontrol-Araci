// @ts-check
import path from 'node:path';
import express from 'express';
import { HttpHatasi, hataYakalayici } from './ara-katman/hata.js';
import { kuralSetiRotasi } from './rotalar/kuralSeti.js';
import { adminGirisRotasi } from './rotalar/adminGiris.js';
import { adminRotasi } from './rotalar/admin.js';

/**
 * Express uygulamasını kurar. listen() çağrılmaz; sunucu.js başlatır.
 * `statikKlasor` verilirse derlenmiş arayüz de aynı uygulamadan sunulur (üretim modu).
 * @param {{ depo: any, ayarlar: ReturnType<typeof import('./ayarlar.js').ayarlariOku>, statikKlasor?: string | null }} bagimliliklar
 * @returns {import('express').Express}
 */
export function uygulamaOlustur({ depo, ayarlar, statikKlasor = null }) {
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

  if (statikKlasor) {
    const indeks = path.resolve(statikKlasor, 'index.html');
    const statikAssets = path.resolve(statikKlasor, 'assets') + path.sep;

    app.use(
      express.static(statikKlasor, {
        index: false,
        setHeaders(res, dosyaYolu) {
          if (path.resolve(dosyaYolu).startsWith(statikAssets)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );

    // SPA geri dönüşü: istemci yolları (/hesapla vb.) index.html ile karşılanır.
    app.use((req, res, next) => {
      const okuma = req.method === 'GET' || req.method === 'HEAD';
      if (!okuma || req.path.startsWith('/api') || path.extname(req.path) || !req.accepts('html')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indeks, (hata) => hata && next(hata));
    });
  }

  app.use(hataYakalayici);
  return app;
}
