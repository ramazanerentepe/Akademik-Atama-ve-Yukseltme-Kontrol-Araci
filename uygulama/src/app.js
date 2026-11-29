// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import express from 'express';
import helmet from 'helmet';
import { hataYakalayici } from './middleware/hata.js';
import { sinirlariOlustur } from './middleware/sinirlar.js';
import { redisSinirDeposu } from './middleware/redisSinirDeposu.js';
import { kuralSetiOnbellegiRepository } from './repositories/kuralSetiOnbellegiRepository.js';
import { adminOturumOnbellegiRepository } from './repositories/adminOturumOnbellegiRepository.js';
import { adminOnbellekliRepository } from './repositories/adminOnbellekliRepository.js';
import { HttpHatasi } from './utils/HttpHatasi.js';
import { adminService } from './services/adminService.js';
import { kuralSetiService } from './services/kuralSetiService.js';
import { saglikRoutes } from './routes/saglikRoutes.js';
import { kuralSetiRoutes } from './routes/kuralSetiRoutes.js';
import { adminGirisRoutes } from './routes/adminGirisRoutes.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { adminYonetimiRoutes } from './routes/adminYonetimiRoutes.js';

/**
 * Express uygulamasını kurar. listen() çağrılmaz; server.js başlatır. Statik dosyaları Apache sunar.
 * `depolar` repository takımıdır ({ kuralSeti, admin, islem }); testlerde bellek içi sahtesi verilir.
 * `sinirlar` deneme sınırlarını (testlerde düşürmek için) değiştirir; her çağrı kendi sayaçlarını kullanır.
 * `redis` (node-redis istemcisi ya da uyumlu sahte) verilirse: kural seti ve admin oturum doğrulaması
 * önbelleklenir, deneme sayaçları Redis'te tutulur. Verilmezse hepsi bellekte/veritabanındadır.
 * `sinirDeposu` sayaç deposu fabrikasını ayrıca değiştirir (varsayılan: redis varsa Redis, yoksa bellek).
 * @param {{
 *   depolar: any,
 *   ayarlar: { jwtGizli: string, jwtSure: string, guvenilirVekil?: string | number | boolean | null },
 *   sinirlar?: import('./middleware/sinirlar.js').Sinirlar,
 *   redis?: any,
 *   sinirDeposu?: import('./middleware/sinirlar.js').DepoFabrikasi,
 *   dogrula?: (json: Object<string, any>) => void
 * }} bagimliliklar
 * @returns {import('express').Express}
 */
export function uygulamaOlustur({ depolar: hamDepolar, ayarlar, sinirlar = {}, dogrula, redis, sinirDeposu }) {
  const depolar = redis && hamDepolar.admin
    ? { ...hamDepolar, admin: adminOnbellekliRepository(hamDepolar.admin, adminOturumOnbellegiRepository(redis)) }
    : hamDepolar;
  const app = express();
  app.disable('x-powered-by');
  if (ayarlar.guvenilirVekil !== undefined && ayarlar.guvenilirVekil !== null) {
    app.set('trust proxy', ayarlar.guvenilirVekil);
  }

  // TLS ve HSTS Apache'dedir; burada yalnızca API yanıtlarına da uygulanan başlıklar kurulur.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          objectSrc: ["'none'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      xFrameOptions: { action: 'deny' },
      strictTransportSecurity: false,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  const siniri = sinirlariOlustur(sinirlar, { depoFabrikasi: sinirDeposu ?? (redis ? redisSinirDeposu(redis) : undefined) });
  app.use('/api/admin/giris', siniri.giris);
  app.use('/api/admin', siniri.yazma);

  const kuralSeti = kuralSetiService({
    depolar,
    dogrula,
    onbellek: redis ? kuralSetiOnbellegiRepository(redis) : undefined,
  });
  const admin = adminService({ depolar, ayarlar });

  app.use(
    '/api',
    saglikRoutes({
      denetimler: {
        db: typeof depolar.ping === 'function' ? () => depolar.ping() : undefined,
        redis: redis ? () => redis.ping() : undefined,
      },
    }),
  );
  app.use('/api', kuralSetiRoutes({ kuralSetiService: kuralSeti }));
  app.use('/api', adminGirisRoutes({ adminService: admin }));
  app.use('/api', adminYonetimiRoutes({ depolar, ayarlar, adminService: admin, sifreSinirlayici: siniri.sifre }));
  app.use('/api', adminRoutes({ depolar, ayarlar, kuralSetiService: kuralSeti }));

  app.use('/api', (req, res, next) => {
    next(new HttpHatasi(404, 'Bulunamadı'));
  });

  app.use(hataYakalayici);
  return app;
}
