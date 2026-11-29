// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { z } from 'zod';
import { HttpHatasi } from '../utils/HttpHatasi.js';
import { asenkron } from '../utils/asenkron.js';

const YENI_ADMIN_SEMASI = z
  .object({
    adSoyad: z.string().trim().min(1).max(120),
    eposta: z.string().trim().toLowerCase().email().max(160),
    sifre: z.string(),
  })
  .strict();

const AKTIFLIK_SEMASI = z.object({ aktif: z.boolean() }).strict();

const SIFRE_DEGISTIR_SEMASI = z
  .object({
    mevcutSifre: z.string().min(1).max(200),
    yeniSifre: z.string(),
  })
  .strict();

/** @param {{ adminService: ReturnType<typeof import('../services/adminService.js').adminService> }} bagimliliklar */
export function adminYonetimiController({ adminService }) {
  return {
    ben: asenkron(async (req, res) => {
      res.json(await adminService.ben(req.admin.id));
    }),

    listele: asenkron(async (req, res) => {
      res.json(await adminService.listele());
    }),

    ekle: asenkron(async (req, res) => {
      const yeni = YENI_ADMIN_SEMASI.parse(req.body);
      res.status(201).json(await adminService.ekle(req.admin.eposta, yeni));
    }),

    aktiflikAyarla: asenkron(async (req, res) => {
      if (!/^[0-9]{1,9}$/.test(req.params.id) || Number(req.params.id) < 1) {
        throw new HttpHatasi(400, 'Geçersiz admin kimliği');
      }
      const { aktif } = AKTIFLIK_SEMASI.parse(req.body);
      res.json(await adminService.aktifligiAyarla(req.admin, Number(req.params.id), aktif));
    }),

    sifreDegistir: asenkron(async (req, res) => {
      const { mevcutSifre, yeniSifre } = SIFRE_DEGISTIR_SEMASI.parse(req.body);
      res.json(await adminService.sifreDegistir(req.admin.id, mevcutSifre, yeniSifre));
    }),
  };
}
