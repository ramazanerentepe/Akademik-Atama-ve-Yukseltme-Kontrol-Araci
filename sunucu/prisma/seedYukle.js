// @ts-check
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { sifreHatasi, ZAYIF_ADMIN_SIFRE_UYARISI } from '../src/servisler/sifreKurali.js';

const SEED_KLASORU = resolve(dirname(fileURLToPath(import.meta.url)), 'seed');
const BCRYPT_MALIYETI = 10;
const ISLEM_ZAMAN_ASIMI_MS = 60_000;

/**
 * @param {string} ad
 * @returns {any}
 */
function seedOku(ad) {
  const yol = resolve(SEED_KLASORU, ad);
  if (!existsSync(yol)) throw new Error(`Seed dosyası bulunamadı: ${ad}`);
  return JSON.parse(readFileSync(yol, 'utf8'));
}

/**
 * Koşulları üst koşullarından sonra gelecek biçimde düzeylere böler
 * (self-referans yabancı anahtar: üst satır önce yazılmalıdır).
 * @param {any[]} kosullar
 * @returns {any[][]}
 */
function kosulDuzeyleri(kosullar) {
  /** @type {any[][]} */
  const duzeyler = [];
  const yazildi = new Set();
  let kalan = kosullar;
  while (kalan.length) {
    const simdi = kalan.filter((k) => k.ustKosulId == null || yazildi.has(k.ustKosulId));
    if (!simdi.length) throw new Error('Koşullarda çözülemeyen üst koşul bağlantısı var');
    simdi.forEach((k) => yazildi.add(k.id));
    duzeyler.push(simdi);
    kalan = kalan.filter((k) => !simdi.includes(k));
  }
  return duzeyler;
}

/**
 * Tüm tabloları temizler, seed JSON'larını yükler ve admin hesabını oluşturur.
 * Tek bir işlemde çalışır; yarıda hata olursa veritabanı eski haliyle kalır.
 * Tekrar çalıştırılabilir.
 *
 * Kimlikler: kural seti, faaliyet türleri (dosya sırası, 1'den) ve koşullar
 * (`ustKosulId` dosya kimlikleriyle birbirine bağlanır) JSON'daki/sıradaki
 * değerlerle açıkça yazılır; böylece kimlikler her yüklemede aynı kalır.
 * Diğer tablolarda kimlik otomatik üretilir.
 *
 * @param {any} prisma PrismaClient
 * @param {{ adminEposta?: string, adminSifre?: string }} [admin]
 */
export async function seedYukle(prisma, { adminEposta, adminSifre } = {}) {
  const eposta = adminEposta?.trim().toLowerCase();
  if (!eposta || !adminSifre) {
    throw new Error('ADMIN_EPOSTA ve ADMIN_SIFRE tanımlı olmalıdır (.env dosyasına yazın)');
  }
  if (sifreHatasi(adminSifre, eposta)) console.warn(ZAYIF_ADMIN_SIFRE_UYARISI);
  const sifreHash = await bcrypt.hash(adminSifre, BCRYPT_MALIYETI);

  const { kuralSeti, kategoriler } = seedOku('kural-seti.json');
  const turler = seedOku('tablo1.json');
  const kosullar = seedOku('kosullar.json');
  const kuralSetiId = kuralSeti.id;
  /** @param {any[]} dizi */
  const kuralSetineBagla = (dizi) => dizi.map((satir) => ({ kuralSetiId, ...satir }));

  const faaliyetTurleri = turler.map((/** @type {any} */ { secenekler, ...tur }, /** @type {number} */ i) => ({
    id: i + 1,
    kuralSetiId,
    ...tur,
  }));
  const puanSecenekleri = turler.flatMap((/** @type {any} */ tur, /** @type {number} */ i) =>
    (tur.secenekler ?? []).map((/** @type {any} */ s, /** @type {number} */ j) => ({
      faaliyetTuruId: i + 1,
      sira: j + 1,
      ...s,
    })),
  );

  await prisma.$transaction(
    async (/** @type {any} */ tx) => {
      // Çocuklardan ebeveynlere sil
      await tx.puanSecenegi.deleteMany({});
      await tx.faaliyetTuru.deleteMany({});
      await tx.kosul.deleteMany({ where: { ustKosulId: { not: null } } });
      await tx.kosul.deleteMany({});
      await tx.baslicaEserKurali.deleteMany({});
      await tx.tavan.deleteMany({});
      await tx.yazarCarpani.deleteMany({});
      await tx.kategori.deleteMany({});
      await tx.kuralSeti.deleteMany({});
      await tx.admin.deleteMany({});

      // Ebeveynlerden çocuklara yaz
      await tx.kuralSeti.create({
        data: { ...kuralSeti, yururlukTarihi: new Date(kuralSeti.yururlukTarihi) },
      });
      await tx.kategori.createMany({ data: kuralSetineBagla(kategoriler) });
      await tx.faaliyetTuru.createMany({ data: faaliyetTurleri });
      await tx.puanSecenegi.createMany({ data: puanSecenekleri });
      await tx.yazarCarpani.createMany({ data: kuralSetineBagla(seedOku('ek1.json')) });
      await tx.tavan.createMany({ data: kuralSetineBagla(seedOku('tavanlar.json')) });
      for (const duzey of kosulDuzeyleri(kosullar)) {
        await tx.kosul.createMany({ data: kuralSetineBagla(duzey) });
      }
      await tx.baslicaEserKurali.createMany({ data: kuralSetineBagla(seedOku('baslica-eser.json')) });
      await tx.admin.create({ data: { adSoyad: 'Yönetici', eposta, sifreHash } });
    },
    { timeout: ISLEM_ZAMAN_ASIMI_MS },
  );
}
