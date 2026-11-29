// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { rateLimit } from 'express-rate-limit';
import { HttpHatasi } from '../utils/HttpHatasi.js';

/** @typedef {{ pencereMs: number, enFazla: number }} Sinir */
/** @typedef {{ giris?: Sinir, yazma?: Sinir, sifre?: Sinir }} Sinirlar */

/**
 * Sayaç deposu üreticisi: önek verir (ör. 'giris'), depo döner; undefined dönerse bellek deposu kullanılır.
 * @typedef {(onek: string) => import('express-rate-limit').Store | undefined} DepoFabrikasi
 */

/**
 * Sayaç deposu hata verirse (Redis kesintisi) istek geçirilmez: "fail-closed" 503.
 * Sınırlayıcı yoksa saldırgan Redis'i düşürerek deneme sınırını aşabilirdi.
 * @param {import('express').RequestHandler} sinirlayici
 * @returns {import('express').RequestHandler}
 */
const kapaliKalan = (sinirlayici) => (req, res, next) =>
  sinirlayici(req, res, (hata) => {
    if (!hata) return next();
    console.error(`[sinir] sayaç deposu hatası, istek reddedildi: ${hata?.message ?? hata}`);
    return next(new HttpHatasi(503, 'Hizmet geçici olarak kullanılamıyor'));
  });

/**
 * @param {string} onek
 * @param {DepoFabrikasi | undefined} depoFabrikasi
 * @param {Sinir} sinir
 * @param {string} ileti
 * @param {object} [ek]
 */
const sinirlayici = (onek, depoFabrikasi, sinir, ileti, ek = {}) => {
  const store = depoFabrikasi?.(onek);
  return kapaliKalan(
    rateLimit({
      windowMs: sinir.pencereMs,
      limit: sinir.enFazla,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { hata: ileti },
      ...(store ? { store } : {}),
      ...ek,
    }),
  );
};

/**
 * Deneme sınırlarını kurar; her çağrı kendi sayaçlarını kullanır.
 * - giris: başarısız girişler (varsayılan 10 / 15 dk)
 * - yazma: admin yazma uçları (varsayılan 120 / dk)
 * - sifre: şifre ucu, admin kimliği başına (varsayılan 5 / 15 dk); kimlik doğrulamasından sonra çalışır
 * Sayaçlar varsayılan olarak bellektedir; `depoFabrikasi` verilirse (Redis) her sınırlayıcı kendi önekiyle
 * o depoyu kullanır, böylece yeniden başlatma ve çoğaltmada sayaçlar korunur.
 * @param {Sinirlar} [sinirlar]
 * @param {{ depoFabrikasi?: DepoFabrikasi }} [secenekler]
 * @returns {{ giris: import('express').RequestHandler, yazma: import('express').RequestHandler, sifre: import('express').RequestHandler }}
 */
export function sinirlariOlustur(sinirlar = {}, { depoFabrikasi } = {}) {
  const {
    giris = { pencereMs: 15 * 60 * 1000, enFazla: 10 },
    yazma = { pencereMs: 60 * 1000, enFazla: 120 },
    sifre = { pencereMs: 15 * 60 * 1000, enFazla: 5 },
  } = sinirlar;
  return {
    giris: sinirlayici('giris', depoFabrikasi, giris, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', { skipSuccessfulRequests: true }),
    yazma: sinirlayici('yazma', depoFabrikasi, yazma, 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.', {
      skip: (/** @type {import('express').Request} */ req) =>
        ['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/giris',
    }),
    sifre: sinirlayici('sifre', depoFabrikasi, sifre, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', {
      skipSuccessfulRequests: true,
      keyGenerator: (/** @type {any} */ req) => `admin:${req.admin.id}`,
    }),
  };
}
