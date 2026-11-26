// @ts-check
import { PrismaClient } from '@prisma/client';
import { seedYukle } from './seedYukle.js';

// Ortam değişkenleri `node --env-file-if-exists=../.env` ile yüklenir (bkz. package.json: db:seed).
const prisma = new PrismaClient();
try {
  await seedYukle(prisma, { adminEposta: process.env.ADMIN_EPOSTA, adminSifre: process.env.ADMIN_SIFRE });
  console.log('Seed yüklendi.');
} catch (hata) {
  console.error(`Seed başarısız: ${hata instanceof Error ? hata.message : hata}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
