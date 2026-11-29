// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { createHash } from 'node:crypto';

/**
 * Bellek içi Redis sahtesi (Map tabanlı, TTL'li). Uygulamanın kullandığı komutları taklit eder:
 * get/set(EX)/del/ping ve rate-limit-redis'in gönderdiği SCRIPT LOAD, EVALSHA, DECR, DEL.
 * `kes()` bağlantı kesintisini, `baglat()` dönüşünü taklit eder (komutlar bağlantı hatasıyla reddedilir).
 * Süre `simdi()` ile ilerletilir (gerçek bekleme yok).
 */
export function sahteRedis() {
  /** @type {Map<string, { deger: string, bitis: number | null }>} */
  const veri = new Map();
  /** @type {Map<string, string>} */
  const betikler = new Map();
  let t = 1_000_000;
  let kopuk = false;
  const sayac = { get: 0, set: 0, del: 0 };

  const kontrol = () => {
    if (kopuk) throw Object.assign(new Error('The client is closed'), { code: 'ClientClosedError' });
  };
  /** @param {string} k */
  const canli = (k) => {
    const s = veri.get(k);
    if (s && s.bitis !== null && s.bitis <= t) veri.delete(k);
    return veri.get(k);
  };
  /** @param {string} k */
  const pttl = (k) => {
    const s = canli(k);
    return !s ? -2 : s.bitis === null ? -1 : s.bitis - t;
  };

  /** @param {string[]} komut */
  async function sendCommand(komut) {
    kontrol();
    const [ad, ...a] = komut;
    switch (ad.toUpperCase()) {
      case 'SCRIPT': {
        const sha = createHash('sha1').update(a[1]).digest('hex');
        betikler.set(sha, a[1]);
        return sha;
      }
      case 'EVALSHA': {
        const betik = betikler.get(a[0]);
        if (!betik) throw new Error('NOSCRIPT No matching script. Please use EVAL.');
        const anahtar = a[2];
        if (betik.includes('INCR')) {
          const pencere = Number(a[3]);
          if (pttl(anahtar) <= 0) {
            veri.set(anahtar, { deger: '1', bitis: t + pencere });
            return [1, pencere];
          }
          const s = /** @type {{ deger: string, bitis: number | null }} */ (canli(anahtar));
          s.deger = String(Number(s.deger) + 1);
          return [Number(s.deger), pttl(anahtar)];
        }
        const s = canli(anahtar);
        return [s ? Number(s.deger) : false, pttl(anahtar)];
      }
      case 'DECR': {
        const s = canli(a[0]);
        if (s) s.deger = String(Number(s.deger) - 1);
        return s ? Number(s.deger) : -1;
      }
      case 'DEL':
        return a.filter((k) => veri.delete(k)).length;
      default:
        throw new Error(`sahte redis: desteklenmeyen komut ${ad}`);
    }
  }

  return {
    sendCommand,
    /** @param {string} k */
    async get(k) {
      kontrol();
      sayac.get++;
      return canli(k)?.deger ?? null;
    },
    /** @param {string} k @param {string} v @param {{ EX?: number }} [o] */
    async set(k, v, o = {}) {
      kontrol();
      sayac.set++;
      veri.set(k, { deger: v, bitis: o.EX ? t + o.EX * 1000 : null });
      return 'OK';
    },
    /** @param {string} k */
    async del(k) {
      kontrol();
      sayac.del++;
      return veri.delete(k) ? 1 : 0;
    },
    async ping() {
      kontrol();
      return 'PONG';
    },
    get isReady() {
      return !kopuk;
    },
    /** Canlı anahtarlar (test incelemesi için). */
    anahtarlar() {
      return [...veri.keys()].filter((k) => canli(k));
    },
    /** @param {string} k */
    ttlMs: (k) => pttl(k),
    /** @param {number} ms */
    ilerlet(ms) {
      t += ms;
    },
    kes() {
      kopuk = true;
    },
    baglat() {
      kopuk = false;
    },
    /** Redis'in veriyi kaybedip yeniden başlamasını taklit eder (betik önbelleği de gider). */
    sifirla() {
      veri.clear();
      betikler.clear();
    },
    sayac,
  };
}
