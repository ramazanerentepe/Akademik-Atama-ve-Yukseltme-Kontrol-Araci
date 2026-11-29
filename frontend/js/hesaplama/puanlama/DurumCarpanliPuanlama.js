// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from '../hatalar.js';
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Taban puan × başvuru/onay/tescil/ticari durum çarpanı (L kategorisi, patent ve tasarım). */
export class DurumCarpanliPuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    super(parametreler);
    this.carpanlar = parametreler.carpanlar ?? { basvuru: 0.25, onay: 0.5, tescil: 1, ticari: 2 };
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    const durum = f.ozellik('durum');
    if (!Object.hasOwn(this.carpanlar, durum)) {
      throw new FaaliyetHatasi(`Faaliyet ${f.id}: tanımsız durum '${durum}'`);
    }
    return yuvarla(this.tabanPuan(f, ks) * this.carpanlar[durum]);
  }
}
