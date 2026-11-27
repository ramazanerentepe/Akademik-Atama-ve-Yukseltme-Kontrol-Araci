// @ts-check
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { sifreHatasi } from '../src/servisler/sifreKurali.js';

const BCRYPT_MALIYETI = 10;

/**
 * ADMIN_EPOSTA / ADMIN_SIFRE ile gelen admin hesabını uygular.
 * - Hesap yoksa oluşturur ('olusturuldu').
 * - Hesap varsa dokunmaz ('mevcut'); panelden yapılan şifre değişikliği korunur.
 * - `sifirla` verilirse var olan hesabın şifresini sıfırlar, etkinleştirir ve oturum sürümünü artırır
 *   ('sifirlandi'); hesap yoksa yine oluşturur.
 * - E-posta ya da şifre verilmemişse hiçbir şey yapmaz ('atlandi').
 * Şifre güvenlik kuralına uymuyorsa hesap yine de yazılır, yalnızca uyarı verilir (konteyner açılışı kırılmaz).
 *
 * @param {any} prisma PrismaClient
 * @param {{ adminEposta?: string, adminSifre?: string, sifirla?: boolean }} [admin]
 * @returns {Promise<'olusturuldu'|'mevcut'|'sifirlandi'|'atlandi'>}
 */
export async function adminGuncelle(prisma, { adminEposta, adminSifre, sifirla = false } = {}) {
  const eposta = adminEposta?.trim().toLowerCase();
  if (!eposta || !adminSifre) return 'atlandi';
  const mevcut = await prisma.admin.findUnique({ where: { eposta } });
  if (mevcut && !sifirla) return 'mevcut';
  if (sifreHatasi(adminSifre, eposta)) {
    console.warn('ADMIN_SIFRE güvenlik kuralına uymuyor (en az 12 karakter, harf ve rakam); panelden değiştirin');
  }
  const sifreHash = await bcrypt.hash(adminSifre, BCRYPT_MALIYETI);
  if (mevcut) {
    await prisma.admin.update({
      where: { eposta },
      data: { sifreHash, aktif: true, oturumSurumu: { increment: 1 } },
    });
    return 'sifirlandi';
  }
  await prisma.admin.create({ data: { adSoyad: 'Yönetici', eposta, sifreHash } });
  return 'olusturuldu';
}

// Doğrudan çalıştırılırsa (docker/baslat.sh): ortam değişkenlerindeki değerleri uygular.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const sonuc = await adminGuncelle(prisma, {
      adminEposta: process.env.ADMIN_EPOSTA,
      adminSifre: process.env.ADMIN_SIFRE,
      sifirla: process.env.ADMIN_SIFRE_SIFIRLA === '1',
    });
    console.log(`Admin hesabı: ${sonuc}.`);
  } catch (hata) {
    console.error(`Admin hesabı güncellenemedi: ${hata instanceof Error ? hata.message : hata}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
