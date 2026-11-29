// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { apiIstek, hataOlustur } from '../api.js';

/**
 * Yönetim oturumu: token `sessionStorage`'da tutulur, sekme kapanınca oturum biter.
 * - sessionStorage okunamaz ya da yazılamazsa (gizli mod, kota, politika) token bu sayfa açık kaldığı sürece
 *   bellekte tutulur. Bellekteki değer varsa tek kaynak odur; böylece eski bir kayıt yeni token'ın önüne geçemez.
 * - Bir admin isteği 401 dönerse oturum "süresi doldu" olarak işaretlenir; token kullanıcı onaylayana kadar
 *   silinmez (düzen bu sırada uyarı penceresini gösterir, düzenleyiciler açık kalır).
 * - Giriş, çıkış ve oturum sonunda yönetim önbelleği temizlenir; önceki adminin verisi sonraki girişte görünmez.
 */

export const OTURUM_ANAHTARI = 'akademik-puan-admin';
export const SURE_DOLDU_MESAJI = 'Oturum süresi doldu, yeniden giriş yapın';

/** @type {Set<() => void>} */
const dinleyiciler = new Set();
let bellekToken = '';
// 401 alındı ama kullanıcı henüz onaylamadı: token silinmez, düzenleyici açık kalır.
let suresiDoldu = false;

/** Yönetim verisinin önbelleği (`admin-` önekli anahtarlar); kullanıcı tarafındaki veriye dokunmaz. */
const onbellek = new Map();

export const adminOnbellek = {
  /** @param {string} anahtar */
  al: (anahtar) => onbellek.get(anahtar),
  /** @param {string} anahtar @param {unknown} deger */
  yaz: (anahtar, deger) => void onbellek.set(anahtar, deger),
  /** @param {string} anahtar */
  varMi: (anahtar) => onbellek.has(anahtar),
  get boyut() {
    return onbellek.size;
  },
  temizle: () => onbellek.clear(),
};

export function tokenOku() {
  if (bellekToken) return bellekToken;
  try {
    return sessionStorage.getItem(OTURUM_ANAHTARI) || '';
  } catch {
    return '';
  }
}

/** @param {string} token */
function tokenYaz(token) {
  bellekToken = '';
  try {
    if (token) sessionStorage.setItem(OTURUM_ANAHTARI, token);
    else sessionStorage.removeItem(OTURUM_ANAHTARI);
  } catch {
    // Yazılamadı: depodaki eski değer okunmasın diye silmeyi dene, token bellekte tutulur.
    try {
      sessionStorage.removeItem(OTURUM_ANAHTARI);
    } catch {
      // Depo tamamen erişilemez; bellek yedeği öncelikli olduğu için sorun olmaz.
    }
    bellekToken = token;
  }
}

/** Token yalnızca bellekte mi (sessionStorage yazılamadı)? Sayfalar arası geçişte bellek korunmaz. */
export const tokenYalnizcaBellekte = () => Boolean(bellekToken);

export const oturumSuresiDolduMu = () => suresiDoldu;

function bildir() {
  dinleyiciler.forEach((dinleyici) => dinleyici());
}

/** @param {() => void} dinleyici @returns {() => void} */
export function oturumaAbone(dinleyici) {
  dinleyiciler.add(dinleyici);
  return () => dinleyiciler.delete(dinleyici);
}

/**
 * @param {string} eposta
 * @param {string} sifre
 */
export async function girisYap(eposta, sifre) {
  const yanit = await apiIstek('/api/admin/giris', { method: 'POST', govde: { eposta, sifre } });
  if (typeof yanit?.token !== 'string' || !yanit.token) throw hataOlustur(0, 'Geçersiz yanıt');
  adminOnbellek.temizle();
  tokenYaz(yanit.token);
  suresiDoldu = false;
  bildir();
}

/**
 * Oturum sürerken token'ı değiştirir (şifre değişince sunucu eski token'ı geçersiz kılar).
 * @param {string} yeniToken
 */
export function tokenGuncelle(yeniToken) {
  tokenYaz(yeniToken);
  suresiDoldu = false;
  bildir();
}

/** Çıkış ve süresi dolan oturumun onaylanması: token ve yönetim önbelleği silinir. */
export function oturumuKapat() {
  tokenYaz('');
  suresiDoldu = false;
  adminOnbellek.temizle();
  bildir();
}

/**
 * Admin uçlarına token'lı istek atar. 401 dönerse oturum süresi doldu olarak işaretlenir; ancak istek
 * gönderildikten sonra token değiştiyse (eski token'dan gelen geç 401) yeni oturuma dokunulmaz.
 * @param {string} yol
 * @param {{ method?: string, govde?: unknown }} [secenekler]
 */
export async function adminIstek(yol, secenekler = {}) {
  const kullanilan = tokenOku();
  try {
    return await apiIstek(yol, { ...secenekler, token: kullanilan });
  } catch (err) {
    if (/** @type {any} */ (err)?.durum === 401 && tokenOku() === kullanilan && !suresiDoldu) {
      suresiDoldu = true;
      bildir();
    }
    throw err;
  }
}

/** Yalnızca testler için: modül düzeyindeki oturum durumunu sıfırlar. */
export function adminOturumunuSifirla() {
  bellekToken = '';
  suresiDoldu = false;
  onbellek.clear();
  dinleyiciler.clear();
}
