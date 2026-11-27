// @ts-check
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { HttpHatasi, hataYakalayici } from './ara-katman/hata.js';
import { kuralSetiRotasi } from './rotalar/kuralSeti.js';
import { adminGirisRotasi } from './rotalar/adminGiris.js';
import { adminRotasi } from './rotalar/admin.js';
import { adminYonetimiRotasi } from './rotalar/adminYonetimi.js';

/**
 * Express uygulamasını kurar. listen() çağrılmaz; sunucu.js başlatır.
 * `statikKlasor` verilirse derlenmiş arayüz de aynı uygulamadan sunulur (üretim modu).
 * `sinirlar` deneme sınırlarını (testlerde düşürmek için) değiştirir; her çağrı kendi sayaçlarını kullanır.
 * @param {{
 *   depo: any,
 *   ayarlar: Partial<ReturnType<typeof import('./ayarlar.js').ayarlariOku>> & { jwtGizli: string, jwtSure: string },
 *   statikKlasor?: string | null,
 *   sinirlar?: { giris?: { pencereMs: number, enFazla: number }, yazma?: { pencereMs: number, enFazla: number }, sifre?: { pencereMs: number, enFazla: number } }
 * }} bagimliliklar
 * @returns {import('express').Express}
 */
export function uygulamaOlustur({ depo, ayarlar, statikKlasor = null, sinirlar = {} }) {
  const app = express();
  app.disable('x-powered-by');
  if (ayarlar.guvenilirVekil !== undefined && ayarlar.guvenilirVekil !== null) {
    app.set('trust proxy', ayarlar.guvenilirVekil);
  }

  const https = Boolean(ayarlar.https);
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          objectSrc: ["'none'"],
          ...(https ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      xFrameOptions: { action: 'deny' },
      strictTransportSecurity: https ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  const {
    giris = { pencereMs: 15 * 60 * 1000, enFazla: 10 },
    yazma = { pencereMs: 60 * 1000, enFazla: 120 },
    sifre = { pencereMs: 15 * 60 * 1000, enFazla: 5 },
  } = sinirlar;
  const sinirlayici = (/** @type {{ pencereMs: number, enFazla: number }} */ s, /** @type {string} */ ileti, /** @type {object} */ ek = {}) =>
    rateLimit({
      windowMs: s.pencereMs,
      limit: s.enFazla,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { hata: ileti },
      ...ek,
    });
  app.use(
    '/api/admin/giris',
    sinirlayici(giris, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', { skipSuccessfulRequests: true }),
  );
  app.use(
    '/api/admin',
    sinirlayici(yazma, 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.', {
      skip: (/** @type {import('express').Request} */ req) =>
        ['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/giris',
    }),
  );

  // Şifre değiştirme: anahtar admin kimliğidir; kimlik doğrulamasından sonra rota içinde çalışır.
  const sifreSinirlayici = sinirlayici(sifre, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', {
    skipSuccessfulRequests: true,
    keyGenerator: (/** @type {any} */ req) => `admin:${req.admin.id}`,
  });

  app.get('/api/saglik', (req, res) => {
    res.json({ durum: 'ok' });
  });

  app.use('/api', kuralSetiRotasi({ depo }));
  app.use('/api', adminGirisRotasi({ depo, ayarlar }));
  app.use('/api', adminYonetimiRotasi({ depo, ayarlar, sifreSinirlayici }));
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
