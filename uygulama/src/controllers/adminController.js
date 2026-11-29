// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { z } from 'zod';
import { asenkron } from '../utils/asenkron.js';
import { kayitIdCoz } from '../utils/dogrulama.js';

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
 * Katsayı düzenleme uçlarının HTTP katmanı: kimlik ve gövde doğrulaması, yanıt şekli.
 * @param {{ kuralSetiService: ReturnType<typeof import('../services/kuralSetiService.js').kuralSetiService> }} bagimliliklar
 */
export function adminController({ kuralSetiService }) {
  return {
    kuralSeti: asenkron(async (req, res) => {
      res.json(await kuralSetiService.yonetimJsonu());
    }),

    puanSecenegiGuncelle: asenkron(async (req, res) => {
      const id = kayitIdCoz(req.params.id);
      const govde = PUAN_SEMASI.parse(req.body);
      res.json(await kuralSetiService.puanSecenegiGuncelle(id, govde));
    }),

    faaliyetTuruGuncelle: asenkron(async (req, res) => {
      const id = kayitIdCoz(req.params.id);
      const govde = FAALIYET_SEMASI.parse(req.body);
      res.json(await kuralSetiService.faaliyetTuruGuncelle(id, govde));
    }),

    yazarCarpanlariniDegistir: asenkron(async (req, res) => {
      const satirlar = YAZAR_SEMASI.parse(req.body);
      res.json(await kuralSetiService.yazarCarpanlariniDegistir(satirlar));
    }),

    tavanGuncelle: asenkron(async (req, res) => {
      const id = kayitIdCoz(req.params.id);
      const govde = TAVAN_SEMASI.parse(req.body);
      res.json(await kuralSetiService.tavanGuncelle(id, govde));
    }),

    kosulGuncelle: asenkron(async (req, res) => {
      const id = kayitIdCoz(req.params.id);
      const govde = KOSUL_SEMASI.parse(req.body);
      res.json(await kuralSetiService.kosulGuncelle(id, govde));
    }),
  };
}
