// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { ikiHane, sayiYaz, yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Taban puan × Ek-1 yazar çarpanı (A, B, D, E kategorileri). */
export class YazarCarpanliPuanlama extends PuanlamaYontemi {
  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    return yuvarla(this.tabanPuan(f, ks) * ks.ek1Carpani(f.yazarSayisi, f.yazarSirasi));
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {string}
   */
  aciklama(f, ks) {
    const carpan = ks.ek1Carpani(f.yazarSayisi, f.yazarSirasi);
    return `${sayiYaz(this.tabanPuan(f, ks))} × ${ikiHane(carpan)} = ${ikiHane(this.hesapla(f, ks))}`;
  }
}
