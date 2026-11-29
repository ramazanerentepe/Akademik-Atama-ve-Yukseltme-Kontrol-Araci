// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { DurumCarpanliPuanlama } from '../puanlama/DurumCarpanliPuanlama.js';
import { EkipPuanlama } from '../puanlama/EkipPuanlama.js';
import { MiktarliPuanlama } from '../puanlama/MiktarliPuanlama.js';
import { RolePuanlama } from '../puanlama/RolePuanlama.js';
import { SecenekliPuanlama } from '../puanlama/SecenekliPuanlama.js';
import { YazarCarpanliPuanlama } from '../puanlama/YazarCarpanliPuanlama.js';
import { YazarSayisinaBolunenPuanlama } from '../puanlama/YazarSayisinaBolunenPuanlama.js';

const YONTEMLER = {
  YAZAR_CARPANLI: YazarCarpanliPuanlama,
  YAZAR_BOLUMLU: YazarSayisinaBolunenPuanlama,
  MIKTARLI: MiktarliPuanlama,
  ROL: RolePuanlama,
  DURUM_CARPANLI: DurumCarpanliPuanlama,
  EKIP: EkipPuanlama,
  SECENEKLI: SecenekliPuanlama,
};

/**
 * Kural setindeki yöntem tipinden puanlama yöntemi nesnesi kurar.
 * @param {string} tip
 * @param {Object<string, any>} parametreler
 * @returns {import('../puanlama/PuanlamaYontemi.js').PuanlamaYontemi}
 */
export function yontemOlustur(tip, parametreler) {
  if (!Object.hasOwn(YONTEMLER, tip)) {
    throw new Error(`Bilinmeyen puanlama yöntemi: ${tip}`);
  }
  const Sinif = YONTEMLER[/** @type {keyof typeof YONTEMLER} */ (tip)];
  return new Sinif(parametreler);
}
