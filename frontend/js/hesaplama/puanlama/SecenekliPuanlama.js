// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Seçeneğe bağlı taban puan; ikinci danışman ise çarpanla azaltılır (I, J, R, H-2…H-4). */
export class SecenekliPuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    super(parametreler);
    this.ikinciDanismanCarpani = parametreler.ikinciDanismanCarpani ?? 0.5;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    return yuvarla(this.tabanPuan(f, ks) * (f.ozellik('ikinciDanisman') ? this.ikinciDanismanCarpani : 1));
  }
}
