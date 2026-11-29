// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Taban puan ÷ yazar sayısı; yeni baskıda ayrıca çarpanla azaltılır (C, F kategorileri). */
export class YazarSayisinaBolunenPuanlama extends PuanlamaYontemi {
  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    const yeniBaskiCarpani = this.parametreler.yeniBaskiCarpani ?? 0.5;
    const carpan = f.ozellik('yeniBaski') ? yeniBaskiCarpani : 1;
    return yuvarla((this.tabanPuan(f, ks) / f.yazarSayisi) * carpan);
  }
}
