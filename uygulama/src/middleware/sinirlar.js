// @ts-check
import { rateLimit } from 'express-rate-limit';

/** @typedef {{ pencereMs: number, enFazla: number }} Sinir */
/** @typedef {{ giris?: Sinir, yazma?: Sinir, sifre?: Sinir }} Sinirlar */

/**
 * @param {Sinir} sinir
 * @param {string} ileti
 * @param {object} [ek]
 */
const sinirlayici = (sinir, ileti, ek = {}) =>
  rateLimit({
    windowMs: sinir.pencereMs,
    limit: sinir.enFazla,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { hata: ileti },
    ...ek,
  });

/**
 * Deneme sınırlarını kurar; her çağrı kendi sayaçlarını kullanır.
 * - giris: başarısız girişler (varsayılan 10 / 15 dk)
 * - yazma: admin yazma uçları (varsayılan 120 / dk)
 * - sifre: şifre ucu, admin kimliği başına (varsayılan 5 / 15 dk); kimlik doğrulamasından sonra çalışır
 * @param {Sinirlar} [sinirlar]
 * @returns {{ giris: import('express').RequestHandler, yazma: import('express').RequestHandler, sifre: import('express').RequestHandler }}
 */
export function sinirlariOlustur(sinirlar = {}) {
  const {
    giris = { pencereMs: 15 * 60 * 1000, enFazla: 10 },
    yazma = { pencereMs: 60 * 1000, enFazla: 120 },
    sifre = { pencereMs: 15 * 60 * 1000, enFazla: 5 },
  } = sinirlar;
  return {
    giris: sinirlayici(giris, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', { skipSuccessfulRequests: true }),
    yazma: sinirlayici(yazma, 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.', {
      skip: (/** @type {import('express').Request} */ req) =>
        ['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/giris',
    }),
    sifre: sinirlayici(sifre, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', {
      skipSuccessfulRequests: true,
      keyGenerator: (/** @type {any} */ req) => `admin:${req.admin.id}`,
    }),
  };
}
