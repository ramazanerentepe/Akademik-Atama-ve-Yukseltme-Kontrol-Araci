// @ts-check
import { Prisma } from '@prisma/client';
import { HttpHatasi } from '../ara-katman/hata.js';

const BAGLANTI_KODLARI = new Set(['P1001', 'P1002']);

/**
 * Prisma bağlantı hatalarını 503'e çevirir, diğerlerini olduğu gibi bırakır.
 * @param {any} hata
 * @returns {any}
 */
function hataCevir(hata) {
  if (hata instanceof Prisma.PrismaClientInitializationError || BAGLANTI_KODLARI.has(hata?.code)) {
    return new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
  }
  return hata;
}

/**
 * Prisma tabanlı depo.
 * @param {any} prisma PrismaClient (ya da işlem istemcisi)
 */
export function prismaDepo(prisma) {
  /** @type {any} */
  const depo = {
    async kuralSetiSatirlari() {
      try {
        const kuralSeti = await prisma.kuralSeti.findFirst({ orderBy: { id: 'asc' } });
        if (!kuralSeti) throw new HttpHatasi(404, 'Kural seti bulunamadı');
        const where = { kuralSetiId: kuralSeti.id };
        const [kategoriler, turler, yazarCarpanlari, tavanlar, kosullar, baslicaEserKurallari] = await Promise.all([
          prisma.kategori.findMany({ where }),
          prisma.faaliyetTuru.findMany({ where, include: { puanSecenekleri: true } }),
          prisma.yazarCarpani.findMany({ where }),
          prisma.tavan.findMany({ where }),
          prisma.kosul.findMany({ where }),
          prisma.baslicaEserKurali.findMany({ where }),
        ]);
        const faaliyetTurleri = turler.map((/** @type {any} */ { puanSecenekleri, ...t }) => ({
          ...t,
          secenekler: puanSecenekleri,
        }));
        return { kuralSeti, kategoriler, faaliyetTurleri, yazarCarpanlari, tavanlar, kosullar, baslicaEserKurallari };
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @param {string} eposta küçük harfe çevrilmiş e-posta
     * @returns {Promise<{ id: number, eposta: string, sifreHash: string, aktif: boolean } | null>}
     */
    async adminBul(eposta) {
      try {
        return await prisma.admin.findUnique({
          where: { eposta },
          select: { id: true, eposta: true, sifreHash: true, aktif: true },
        });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @template T
     * @param {(depo: any) => Promise<T>} fn
     * @returns {Promise<T>}
     */
    async islem(fn) {
      try {
        return await prisma.$transaction((/** @type {any} */ tx) => fn(prismaDepo(tx)));
      } catch (hata) {
        throw hataCevir(hata);
      }
    },
  };
  return depo;
}
