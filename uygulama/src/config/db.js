// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import mysql from 'mysql2/promise';

/**
 * mysql2 bağlantı havuzu. Ondalıklar sayı (decimalNumbers), tarihler UTC (timezone 'Z') gelir;
 * JSON sütunlar nesne olarak çözülür.
 * @param {{ host: string, port: number, adi: string, kullanici: string, sifre: string }} db
 * @returns {import('mysql2/promise').Pool}
 */
export function havuzOlustur(db) {
  const havuz = mysql.createPool({
    host: db.host,
    port: db.port,
    user: db.kullanici,
    password: db.sifre,
    database: db.adi,
    charset: 'utf8mb4',
    timezone: 'Z',
    decimalNumbers: true,
    waitForConnections: true,
    connectionLimit: 10,
  });
  utcOturumu(havuz);
  return havuz;
}

/**
 * Havuzun açtığı her bağlantının oturum saat dilimini UTC yapar (NOW() ve TIMESTAMP dönüşümleri
 * sunucu ayarından bağımsız olsun). Olay bağlantı kullanıcıya verilmeden önce tetiklenir ve
 * sorgular bağlantıda sıraya girdiği için SET her zaman ilk çalışır.
 * @param {{ pool: { on: (olay: string, fn: (baglanti: any) => void) => any } }} havuz mysql2/promise havuzu (alttaki havuz kullanılır)
 */
export function utcOturumu(havuz) {
  havuz.pool.on('connection', (baglanti) => {
    baglanti.query("SET time_zone = '+00:00'");
  });
}

const bekle = (/** @type {number} */ ms) => new Promise((coz) => setTimeout(coz, ms));

/**
 * Veritabanı sorgu kabul edene kadar bekler (konteyner açılışında MySQL geç hazır olabilir).
 * Aralık her denemede 1 sn artar, en çok 5 sn olur; süre dolunca son hatayla reddeder.
 * @param {{ query: (sql: string) => Promise<any> }} havuz
 * @param {{ sureMs?: number, bekleyici?: (ms: number) => Promise<void>, simdi?: () => number, log?: (m: string) => void }} [secenekler]
 */
export async function veritabaniHazirBekle(
  havuz,
  { sureMs = 60_000, bekleyici = bekle, simdi = Date.now, log = console.log } = {},
) {
  const bitis = simdi() + sureMs;
  let aralik = 1000;
  for (let deneme = 1; ; deneme++) {
    try {
      await havuz.query('SELECT 1');
      return;
    } catch (hata) {
      if (simdi() + aralik >= bitis) {
        throw new Error(`Veritabanına ${Math.round(sureMs / 1000)} sn içinde bağlanılamadı (${/** @type {any} */ (hata)?.code ?? /** @type {any} */ (hata)?.message})`);
      }
      log(`Veritabanı henüz hazır değil (deneme ${deneme}); ${aralik / 1000} sn sonra yeniden denenecek`);
      await bekleyici(aralik);
      aralik = Math.min(aralik + 1000, 5000);
    }
  }
}
