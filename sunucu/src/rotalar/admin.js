// @ts-check
import { Router } from 'express';
import { z } from 'zod';
import { adminKimlik } from '../ara-katman/adminKimlik.js';
import { HttpHatasi } from '../ara-katman/hata.js';
import { kuralSetiJsonu } from '../servisler/kuralSetiDonusturucu.js';
import { kuralSetiniDogrula, parametreleriBirlestir } from '../servisler/kuralSetiDogrulayici.js';

const parametreNesnesi = z.record(z.string(), z.any());
const enAzBirAlan = (/** @type {Object<string, any>} */ g) => Object.values(g).some((d) => d !== undefined);
const ENAZ_BIR = { message: 'En az bir alan gönderilmelidir' };

/** puan: 0–1000, en fazla iki ondalık (DECIMAL(7,2)). */
const puan = z.number().min(0).max(1000).refine((p) => Math.abs(Math.round(p * 100) - p * 100) < 1e-6, {
  message: 'En fazla iki ondalık basamak',
});

const PUAN_SEMASI = z.object({ puan, etiket: z.string().min(1).max(100).optional() }).strict();

const FAALIYET_SEMASI = z
  .object({
    yontemParametreleri: parametreNesnesi.optional(),
    aktif: z.boolean().optional(),
    aciklama: z.string().max(5000).nullable().optional(),
  })
  .strict()
  .refine(enAzBirAlan, ENAZ_BIR);

/** çarpan: 0–1, en fazla üç ondalık (DECIMAL(4,3)); veritabanı sessizce yuvarlamasın. */
const CARPAN = z.number().min(0).max(1).refine((c) => Math.abs(Math.round(c * 1000) - c * 1000) < 1e-6, {
  message: 'En fazla üç ondalık basamak',
});
const YAZAR_SATIRI = z
  .object({
    yazarSayisiMin: z.number().int().min(1),
    yazarSayisiMax: z.number().int().min(1).nullable(),
    ilkIsim: CARPAN,
    digerleri: CARPAN.nullable(),
  })
  .strict();
const YAZAR_SEMASI = z.array(YAZAR_SATIRI).min(1).max(200);

const TAVAN_SEMASI = z.object({ parametreler: parametreNesnesi }).strict();

const KOSUL_SEMASI = z
  .object({
    parametreler: parametreNesnesi.optional(),
    mesajSablonu: z.string().max(255).optional(),
    aciklama: z.string().max(255).optional(),
  })
  .strict()
  .refine(enAzBirAlan, ENAZ_BIR);

/**
 * Ek-1 aralıkları 1'den başlamalı, çakışmamalı, boşluk içermemeli ve son aralık açık uçlu olmalıdır.
 * @param {z.infer<typeof YAZAR_SEMASI>} satirlar
 * @returns {z.infer<typeof YAZAR_SEMASI>} yazar sayısına göre sıralı
 */
function yazarAraliklariniDogrula(satirlar) {
  const sirali = [...satirlar].sort((a, b) => a.yazarSayisiMin - b.yazarSayisiMin);
  const hata = (/** @type {string} */ m) => new HttpHatasi(400, `Yazar çarpanı aralıkları geçersiz: ${m}`);
  let beklenen = 1;
  sirali.forEach((s, i) => {
    if (s.yazarSayisiMin !== beklenen) {
      throw hata(s.yazarSayisiMin < beklenen
        ? `${s.yazarSayisiMin} yazar birden çok satırda geçiyor`
        : `${beklenen} yazar için satır yok`);
    }
    const son = i === sirali.length - 1;
    if (s.yazarSayisiMax === null) {
      if (!son) throw hata('Açık uçlu satır en sonda olmalı');
    } else {
      if (s.yazarSayisiMax < s.yazarSayisiMin) throw hata('Üst sınır alt sınırdan küçük olamaz');
      if (son) throw hata('Son satır açık uçlu (üst sınırı boş) olmalı');
      beklenen = s.yazarSayisiMax + 1;
    }
    if (s.digerleri === null && (s.yazarSayisiMax === null || s.yazarSayisiMax > 1)) {
      throw hata('İki ve daha çok yazarlı satırlarda "digerleri" çarpanı gerekli');
    }
  });
  return sirali;
}

/**
 * @param {string} deger
 * @returns {number}
 */
function idCoz(deger) {
  if (!/^\d{1,9}$/.test(deger)) throw new HttpHatasi(404, 'Kayıt bulunamadı');
  return Number(deger);
}

/**
 * @param {any[]} dizi
 * @param {number} id
 */
function satirBul(dizi, id) {
  const satir = dizi.find((s) => s.id === id);
  if (!satir) throw new HttpHatasi(404, 'Kayıt bulunamadı');
  return satir;
}

/**
 * Admin uçları; hepsi `adminKimlik` arkasındadır.
 * @param {{ depo: any, ayarlar: { jwtGizli: string }, dogrula?: (json: Object<string, any>) => void }} bagimliliklar
 * @returns {import('express').Router}
 */
export function adminRotasi({ depo, ayarlar, dogrula = kuralSetiniDogrula }) {
  const router = Router();
  router.use('/admin', adminKimlik(ayarlar, depo));

  const yonetimJsonu = async () => kuralSetiJsonu(await depo.kuralSetiSatirlari(), { pasifleriDahilEt: true });

  /**
   * Yazmayı tek işlemde yapar: değişiklik → dokunma → doğrulama; hata olursa geri alınır.
   * @param {(d: any, satirlar: any) => Promise<void>} degistir
   */
  async function yaz(degistir) {
    await depo.islem(async (/** @type {any} */ d) => {
      await degistir(d, await d.kuralSetiSatirlari());
      await d.kuralSetiDokun();
      dogrula(kuralSetiJsonu(await d.kuralSetiSatirlari(), { pasifleriDahilEt: true }));
    });
    return yonetimJsonu();
  }

  /** @param {(req: import('express').Request) => Promise<any>} is */
  const sar = (is) => async (/** @type {any} */ req, /** @type {any} */ res, /** @type {any} */ next) => {
    try {
      res.json(await is(req));
    } catch (hata) {
      next(hata);
    }
  };

  router.get('/admin/kural-seti', sar(() => yonetimJsonu()));

  router.patch('/admin/puan-secenekleri/:id', sar(async (req) => {
    const id = idCoz(req.params.id);
    const govde = PUAN_SEMASI.parse(req.body);
    return yaz((d) => d.puanSecenegiGuncelle(id, govde));
  }));

  router.patch('/admin/faaliyet-turleri/:id', sar(async (req) => {
    const id = idCoz(req.params.id);
    const govde = FAALIYET_SEMASI.parse(req.body);
    return yaz(async (d, satirlar) => {
      const tur = satirBul(satirlar.faaliyetTurleri, id);
      const degisiklik = { ...govde };
      if (govde.yontemParametreleri !== undefined) {
        degisiklik.yontemParametreleri = parametreleriBirlestir(tur.yontemParametreleri ?? {}, govde.yontemParametreleri);
      }
      await d.faaliyetTuruGuncelle(id, degisiklik);
    });
  }));

  router.put('/admin/yazar-carpanlari', sar(async (req) => {
    const satirlar = yazarAraliklariniDogrula(YAZAR_SEMASI.parse(req.body));
    return yaz((d) => d.yazarCarpanlariniDegistir(satirlar));
  }));

  router.patch('/admin/tavanlar/:id', sar(async (req) => {
    const id = idCoz(req.params.id);
    const govde = TAVAN_SEMASI.parse(req.body);
    return yaz(async (d, satirlar) => {
      const tavan = satirBul(satirlar.tavanlar, id);
      await d.tavanGuncelle(id, { parametreler: parametreleriBirlestir(tavan.parametreler ?? {}, govde.parametreler) });
    });
  }));

  router.patch('/admin/kosullar/:id', sar(async (req) => {
    const id = idCoz(req.params.id);
    const govde = KOSUL_SEMASI.parse(req.body);
    return yaz(async (d, satirlar) => {
      const kosul = satirBul(satirlar.kosullar, id);
      const degisiklik = { ...govde };
      if (govde.parametreler !== undefined) {
        degisiklik.parametreler = parametreleriBirlestir(kosul.parametreler ?? {}, govde.parametreler);
      }
      await d.kosulGuncelle(id, degisiklik);
    });
  }));

  return router;
}
