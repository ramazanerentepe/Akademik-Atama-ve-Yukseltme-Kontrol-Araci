// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Filtre } from '../modeller/Filtre.js';
import { MinPuanKosulu } from '../kosul/MinPuanKosulu.js';
import { MinAdetKosulu } from '../kosul/MinAdetKosulu.js';
import { IkameliPuanKosulu } from '../kosul/IkameliPuanKosulu.js';
import { BeyanKosulu } from '../kosul/BeyanKosulu.js';
import { BirindenBiriKosulu } from '../kosul/BirindenBiriKosulu.js';
import { BaslicaEserKosulu } from '../kosul/BaslicaEserKosulu.js';

const TIPLER = [
  'MIN_PUAN', 'MIN_ADET', 'IKAMELI_PUAN', 'BEYAN', 'BIRINDEN_BIRI', 'BASLICA_ESER',
];

/**
 * Kural setindeki koşul kaydından koşul nesnesi kurar. Kayıttaki `parametreler`
 * kayıt alanlarıyla birleştirilir; `filtre` aynı parametrelerden kurulur.
 * `tuketmez` verilirse `tuketir` her zaman false olur (parametreler geçersiz kılamaz).
 * @param {Object<string, any>} kayit
 * @param {{baslicaTanimi?: import('../kosul/BaslicaEserTanimi.js').BaslicaEserTanimi,
 *   tuketmez?: boolean}} [secenekler]
 * @returns {import('../kosul/Kosul.js').Kosul}
 */
export function kosulOlustur(kayit, { baslicaTanimi, tuketmez = false } = {}) {
  if (!TIPLER.includes(kayit.tip)) {
    throw new Error(`Bilinmeyen koşul tipi: ${kayit.tip}`);
  }
  const p = { ...kayit, ...kayit.parametreler, filtre: new Filtre(kayit.parametreler) };
  if (tuketmez) p.tuketir = false;
  switch (kayit.tip) {
    case 'MIN_PUAN':
      return new MinPuanKosulu(p);
    case 'MIN_ADET':
      return new MinAdetKosulu(p);
    case 'IKAMELI_PUAN':
      if (!kayit.parametreler?.ikame) {
        throw new Error(`İkameli koşulda ikame tanımı eksik: ${kayit.maddeNo}`);
      }
      return new IkameliPuanKosulu({
        ...p,
        ikameFiltre: new Filtre({ tarihSiniri: p.tarihSiniri, ...p.ikame }),
      });
    case 'BEYAN':
      return new BeyanKosulu(p);
    case 'BIRINDEN_BIRI':
      return new BirindenBiriKosulu({
        ...p,
        altKosullar: (kayit.altlar ?? []).map((/** @type {any} */ a) =>
          kosulOlustur(a, { baslicaTanimi, tuketmez: true }),
        ),
      });
    default:
      if (baslicaTanimi === undefined) {
        throw new Error(`Başlıca eser koşulu için tanım verilmedi: ${kayit.maddeNo}`);
      }
      return new BaslicaEserKosulu({ ...p, tanim: baslicaTanimi });
  }
}
