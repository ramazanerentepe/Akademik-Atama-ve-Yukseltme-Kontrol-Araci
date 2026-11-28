// @ts-check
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
]);

/**
 * Bağlantı hatalarını 503'e çevirir, diğerlerini olduğu gibi bırakır.
 * @param {any} hata
 * @returns {any}
 */
export function hataCevir(hata) {
  if (hata instanceof HttpHatasi) return hata;
  if (BAGLANTI_KODLARI.has(hata?.code)) return new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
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
 * `db` zaten bir işlem bağlantısıysa (getConnection yok) yeni transaction açmaz, iç içe çağrı güvenlidir.
 * @template T
 * @param {any} db havuz ya da bağlantı
 * @param {(baglanti: any) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function islem(db, fn) {
  if (typeof db.getConnection !== 'function') return fn(db);
  /** @type {any} */
  let baglanti;
  try {
    baglanti = await db.getConnection();
  } catch (hata) {
    throw hataCevir(hata);
  }
  try {
    await baglanti.beginTransaction();
    const sonuc = await fn(baglanti);
    await baglanti.commit();
    return sonuc;
  } catch (hata) {
    try {
      await baglanti.rollback();
    } catch {
      // Bağlantı kopmuş olabilir; asıl hata önemlidir.
    }
    throw hataCevir(hata);
  } finally {
    baglanti.release();
  }
}
