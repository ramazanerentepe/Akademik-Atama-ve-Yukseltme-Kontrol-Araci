// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { createClient } from 'redis';

const bekle = (/** @type {number} */ ms) => new Promise((coz) => setTimeout(coz, ms));

/**
 * node-redis istemcisi. Bağlantı kopunca sınırsız yeniden bağlanır (aralık 100 ms'den 3 sn'ye artar);
 * yalnızca açılışta ilk bağlantı `baslangicSureMs` içinde kurulamazsa vazgeçilir.
 * Çevrimdışıyken komutlar kuyruğa alınmaz, hemen reddedilir (`disableOfflineQueue`): önbellek
 * kullanan istekler bekletilmeden veritabanına düşer, sınırlayıcılar anında 503 verir.
 * Hata olayında yalnızca ileti loglanır; şifre loglanmaz (ileti şifre içermez).
 * @param {{ host: string, port: number, sifre?: string }} redis
 * @param {{ baslangicSureMs?: number, log?: (m: string) => void }} [secenekler]
 * @returns {ReturnType<typeof createClient>}
 */
export function redisIstemcisiOlustur({ host, port, sifre }, { baslangicSureMs = 60_000, log = console.error } = {}) {
  const baslangic = Date.now();
  /** @type {ReturnType<typeof createClient>} */
  const istemci = createClient({
    socket: {
      host,
      port,
      connectTimeout: 5000,
      reconnectStrategy: (deneme) => {
        const hazirdi = istemci.isReady || istemciHazirOldu;
        if (!hazirdi && Date.now() - baslangic >= baslangicSureMs) {
          return new Error(`Redis'e ${Math.round(baslangicSureMs / 1000)} sn içinde bağlanılamadı`);
        }
        return Math.min(deneme * 100, 3000);
      },
    },
    ...(sifre ? { password: sifre } : {}),
    disableOfflineQueue: true,
  });
  let istemciHazirOldu = false;
  istemci.on('ready', () => {
    istemciHazirOldu = true;
  });
  istemci.on('error', (hata) => {
    log(`[redis] ${hata?.code ?? hata?.name ?? 'hata'}: ${hata?.message ?? hata}`);
  });
  return istemci;
}

/**
 * Redis komut kabul edene kadar bekler (konteyner açılışında geç hazır olabilir) ve ping ile doğrular.
 * Süre dolunca reddeder.
 * @param {ReturnType<typeof createClient>} istemci
 * @param {{ log?: (m: string) => void }} [secenekler]
 */
export async function redisHazirBekle(istemci, { log = console.log } = {}) {
  await istemci.connect();
  await istemci.ping();
  log('Redis bağlantısı kuruldu');
}

/**
 * Bağlantıyı düzgünce kapatır; olmazsa zorla keser.
 * @param {{ quit: () => Promise<any>, destroy?: () => void, disconnect?: () => any, isOpen?: boolean }} istemci
 */
export async function redisKapat(istemci) {
  if (!istemci.isOpen) return;
  try {
    await Promise.race([istemci.quit(), bekle(2000).then(() => Promise.reject(new Error('zaman aşımı')))]);
  } catch {
    istemci.destroy?.();
  }
}
