// @ts-check
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const BCRYPT_MALIYETI = 10;

/**
 * Verilen e-posta ve parolayla admin hesabını oluşturur ya da günceller (küçük harfli e-postaya göre).
 * Var olan hesabın parolası değişir ve hesap etkinleştirilir; başka hiçbir veriye dokunulmaz.
 * Değer verilmemişse hiçbir şey yapmaz.
 *
 * @param {any} prisma PrismaClient
 * @param {{ adminEposta?: string, adminSifre?: string }} [admin]
 * @returns {Promise<'olusturuldu'|'guncellendi'|'atlandi'>}
 */
export async function adminGuncelle(prisma, { adminEposta, adminSifre } = {}) {
  const eposta = adminEposta?.trim().toLowerCase();
  if (!eposta || !adminSifre) return 'atlandi';
  const sifreHash = await bcrypt.hash(adminSifre, BCRYPT_MALIYETI);
  const mevcut = await prisma.admin.findUnique({ where: { eposta } });
  await prisma.admin.upsert({
    where: { eposta },
    update: { sifreHash, aktif: true },
    create: { adSoyad: 'Yönetici', eposta, sifreHash },
  });
  return mevcut ? 'guncellendi' : 'olusturuldu';
}

// Doğrudan çalıştırılırsa (docker/baslat.sh): ortam değişkenlerindeki değerleri uygular.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const sonuc = await adminGuncelle(prisma, {
      adminEposta: process.env.ADMIN_EPOSTA,
      adminSifre: process.env.ADMIN_SIFRE,
    });
    console.log(`Admin hesabı: ${sonuc}.`);
  } catch (hata) {
    console.error(`Admin hesabı güncellenemedi: ${hata instanceof Error ? hata.message : hata}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
