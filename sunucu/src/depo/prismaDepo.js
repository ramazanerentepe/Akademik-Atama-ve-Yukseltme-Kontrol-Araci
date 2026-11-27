// @ts-check
import { Prisma } from '@prisma/client';
import { HttpHatasi } from '../ara-katman/hata.js';

const BAGLANTI_KODLARI = new Set(['P1001', 'P1002']);
const KAYIT_YOK_KODU = 'P2025';

/**
 * Prisma bağlantı hatalarını 503'e çevirir, diğerlerini olduğu gibi bırakır.
 * @param {any} hata
 * @returns {any}
 */
function hataCevir(hata) {
  if (hata instanceof Prisma.PrismaClientInitializationError || BAGLANTI_KODLARI.has(hata?.code)) {
    return new HttpHatasi(503, 'Veritabanına ulaşılamıyor');
  }
  if (hata?.code === KAYIT_YOK_KODU) return new HttpHatasi(404, 'Kayıt bulunamadı');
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
     * @returns {Promise<{ id: number, eposta: string, sifreHash: string, aktif: boolean, oturumSurumu: number } | null>}
     */
    async adminBul(eposta) {
      try {
        return await prisma.admin.findUnique({
          where: { eposta },
          select: { id: true, eposta: true, sifreHash: true, aktif: true, oturumSurumu: true },
        });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * Oturum doğrulaması için: admin silinmiş ya da pasifleşmiş olabilir.
     * @param {number} id
     * @returns {Promise<{ id: number, eposta: string, aktif: boolean, oturumSurumu: number } | null>}
     */
    async adminIdIleBul(id) {
      try {
        return await prisma.admin.findUnique({
          where: { id },
          select: { id: true, eposta: true, aktif: true, oturumSurumu: true },
        });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @param {number} id
     * @param {{ puan?: number, etiket?: string }} degisiklik
     */
    async puanSecenegiGuncelle(id, { puan, etiket }) {
      try {
        await prisma.puanSecenegi.update({ where: { id }, data: { puan, etiket } });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @param {number} id
     * @param {{ yontemParametreleri?: any, aktif?: boolean, aciklama?: string|null }} degisiklik
     */
    async faaliyetTuruGuncelle(id, { yontemParametreleri, aktif, aciklama }) {
      try {
        await prisma.faaliyetTuru.update({ where: { id }, data: { yontemParametreleri, aktif, aciklama } });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * Tüm Ek-1 tablosunu verilen satırlarla değiştirir.
     * @param {{ yazarSayisiMin: number, yazarSayisiMax: number|null, ilkIsim: number, digerleri: number|null }[]} satirlar
     */
    async yazarCarpanlariniDegistir(satirlar) {
      try {
        const kuralSeti = await prisma.kuralSeti.findFirst({ orderBy: { id: 'asc' } });
        if (!kuralSeti) throw new HttpHatasi(404, 'Kural seti bulunamadı');
        await prisma.yazarCarpani.deleteMany({ where: { kuralSetiId: kuralSeti.id } });
        await prisma.yazarCarpani.createMany({
          data: satirlar.map((s) => ({
            kuralSetiId: kuralSeti.id,
            yazarSayisiMin: s.yazarSayisiMin,
            yazarSayisiMax: s.yazarSayisiMax,
            ilkIsim: s.ilkIsim,
            digerleri: s.digerleri,
          })),
        });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @param {number} id
     * @param {{ parametreler?: any }} degisiklik
     */
    async tavanGuncelle(id, { parametreler }) {
      try {
        await prisma.tavan.update({ where: { id }, data: { parametreler } });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /**
     * @param {number} id
     * @param {{ parametreler?: any, mesajSablonu?: string, aciklama?: string }} degisiklik
     */
    async kosulGuncelle(id, { parametreler, mesajSablonu, aciklama }) {
      try {
        await prisma.kosul.update({ where: { id }, data: { parametreler, mesajSablonu, aciklama } });
      } catch (hata) {
        throw hataCevir(hata);
      }
    },

    /** Kural setinin `guncellenmeTarihi` alanını şimdiye çeker. */
    async kuralSetiDokun() {
      try {
        const kuralSeti = await prisma.kuralSeti.findFirst({ orderBy: { id: 'asc' } });
        if (!kuralSeti) throw new HttpHatasi(404, 'Kural seti bulunamadı');
        await prisma.kuralSeti.update({ where: { id: kuralSeti.id }, data: { guncellenmeTarihi: new Date() } });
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
