// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import bcrypt from 'bcryptjs';
import { sifreHatasi, ZAYIF_ADMIN_SIFRE_UYARISI } from './sifreKurali.js';

const BCRYPT_MALIYETI = 10;
export const SIFIRLAMA_UYARISI =
  'UYARI: Admin şifresi sıfırlandı; ADMIN_SIFRE_SIFIRLA değişkenini kaldırıp yeniden başlatın (aksi halde her açılışta sıfırlanır).';

/**
 * ADMIN_EPOSTA / ADMIN_SIFRE ile gelen admin hesabını uygular.
 * - Hesap yoksa oluşturur ('olusturuldu').
 * - Hesap varsa dokunmaz ('mevcut'); panelden yapılan şifre değişikliği korunur.
 * - `sifirla` verilirse var olan hesabın şifresini sıfırlar, etkinleştirir ve oturum sürümünü artırır
 *   ('sifirlandi'); hesap yoksa yine oluşturur.
 * - E-posta ya da şifre verilmemişse hiçbir şey yapmaz ('atlandi').
 * Şifre güvenlik kuralına uymuyorsa hesap yine de yazılır, yalnızca uyarı verilir (konteyner açılışı kırılmaz).
 *
 * @param {{ admin: any }} depolar
 * @param {{ eposta?: string, sifre?: string, sifirla?: boolean }} [istek]
 * @returns {Promise<'olusturuldu'|'mevcut'|'sifirlandi'|'atlandi'>}
 */
export async function adminBaslat(depolar, { eposta: ham, sifre, sifirla = false } = {}) {
  const eposta = ham?.trim().toLowerCase();
  if (!eposta || !sifre) return 'atlandi';
  const mevcut = await depolar.admin.epostaIleBul(eposta);
  if (mevcut && !sifirla) return 'mevcut';
  if (sifreHatasi(sifre, eposta)) {
    console.warn(ZAYIF_ADMIN_SIFRE_UYARISI);
  }
  const sifreHash = await bcrypt.hash(sifre, BCRYPT_MALIYETI);
  if (mevcut) {
    await depolar.admin.sifirla(mevcut.id, sifreHash);
    console.warn(SIFIRLAMA_UYARISI);
    return 'sifirlandi';
  }
  await depolar.admin.olustur({ adSoyad: 'Yönetici', eposta, sifreHash });
  return 'olusturuldu';
}
