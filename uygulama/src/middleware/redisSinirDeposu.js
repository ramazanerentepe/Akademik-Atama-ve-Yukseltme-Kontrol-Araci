// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { RedisStore } from 'rate-limit-redis';

/**
 * Deneme sınırları için Redis sayaç deposu fabrikası. Her sınırlayıcı ayrı önek kullanır
 * (`sinir:giris:`, `sinir:yazma:`, `sinir:sifre:`); anahtarlar pencere süresince yaşar (PX).
 * @param {{ sendCommand: (komut: string[]) => Promise<any> }} redis node-redis istemcisi (ya da uyumlu)
 * @returns {import('./sinirlar.js').DepoFabrikasi}
 */
export function redisSinirDeposu(redis) {
  return (onek) =>
    new RedisStore({
      prefix: `sinir:${onek}:`,
      sendCommand: (...komut) => redis.sendCommand(komut),
    });
}
