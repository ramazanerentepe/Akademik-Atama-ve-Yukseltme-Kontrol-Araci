// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HttpHatasi } from '../utils/HttpHatasi.js';

const BAGLANTI_KODLARI = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'PROTOCOL_CONNECTION_LOST',
  'ER_SERVER_SHUTDOWN',
  'ER_CON_COUNT_ERROR',
]);

const YARIS_KODLARI = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);
const MESGUL_MESAJI = 'Veritabanı meşgul, lütfen tekrar deneyin';

/** mysql2 kapanmış havuz için kodsuz hata verir. */
const havuzKapali = (/** @type {any} */ hata) => hata instanceof Error && hata.message === 'Pool is closed.';

/**
 * Bağlantı hatalarını 503'e çevirir, diğerlerini olduğu gibi bırakır.
 * @param {any} hata
 * @returns {any}
 */
export function hataCevir(hata) {
  if (hata instanceof HttpHatasi) return hata;
  if (YARIS_KODLARI.has(hata?.code)) return new HttpHatasi(503, MESGUL_MESAJI);
  if (BAGLANTI_KODLARI.has(hata?.code) || havuzKapali(hata)) return new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
  return hata;
}

/**
 * Tek sorgu çalıştırır (hazırlanmış ifade); bağlantı hatalarını 503'e çevirir.
 * @param {any} db havuz ya da işlem bağlantısı
 * @param {string} sql
 * @param {any[]} [parametreler]
 * @returns {Promise<any>} SELECT için satır dizisi, diğerleri için ResultSetHeader
 */
export async function sorgula(db, sql, parametreler = []) {
  try {
    const [sonuc] = await db.execute(sql, parametreler);
    return sonuc;
  } catch (hata) {
    throw hataCevir(hata);
  }
}

/**
 * `fn`'i tek transaction içinde çalıştırır: hata olursa geri alır, yoksa onaylar.
 * Kilitlenme (deadlock) ya da kilit bekleme zaman aşımı olursa işlem bir kez daha denenir;
 * ikinci deneme de başarısız olursa 503 döner. `fn` bu yüzden iki kez çalışabilir.
 * `db` zaten bir işlem bağlantısıysa (getConnection yok) yeni transaction açmaz, iç içe çağrı güvenlidir.
 * @template T
 * @param {any} db havuz ya da bağlantı
 * @param {(baglanti: any) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function islem(db, fn) {
  if (typeof db.getConnection !== 'function') return fn(db);
  try {
    return await tekIslem(db, fn);
  } catch (hata) {
    if (!YARIS_KODLARI.has(/** @type {any} */ (hata)?.code)) throw hataCevir(hata);
  }
  try {
    return await tekIslem(db, fn);
  } catch (hata) {
    throw hataCevir(hata);
  }
}

/**
 * @template T
 * @param {any} db
 * @param {(baglanti: any) => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function tekIslem(db, fn) {
  const baglanti = await db.getConnection();
  let temiz = true;
  try {
    await baglanti.beginTransaction();
    const sonuc = await fn(baglanti);
    await baglanti.commit();
    return sonuc;
  } catch (hata) {
    try {
      await baglanti.rollback();
    } catch {
      // Geri alma başarısızsa bağlantının durumu belirsizdir; havuza geri verilmez.
      temiz = false;
    }
    throw hata;
  } finally {
    if (temiz) baglanti.release();
    else baglanti.destroy();
  }
}
