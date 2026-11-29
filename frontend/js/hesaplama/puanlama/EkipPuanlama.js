// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Ekip çalışması ise taban puan ekip çarpanıyla azaltılır (M kategorisi). */
export class EkipPuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    super(parametreler);
    this.ekipCarpani = parametreler.ekipCarpani ?? 0.5;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    return yuvarla(this.tabanPuan(f, ks) * (f.ozellik('ekip') ? this.ekipCarpani : 1));
  }
}
