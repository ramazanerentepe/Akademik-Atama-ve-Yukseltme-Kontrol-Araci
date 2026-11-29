// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/**
 * Taban puan × miktar (G, H-1, K-6, N, O, S). `birim` yalnızca bilgi amaçlıdır (ör. 'atıf');
 * hesaplamada kullanılmaz. `minMiktar` verilirse daha az miktar 0 puan alır
 * (ör. K-6 en az 2 ay, N-1 en az 3 ay).
 */
export class MiktarliPuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    super(parametreler);
    this.birim = parametreler.birim ?? 'adet';
    /** @type {number|null} */
    this.minMiktar = parametreler.minMiktar ?? null;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @returns {boolean}
   */
  #yetersiz(f) {
    return this.minMiktar !== null && f.miktar < this.minMiktar;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    if (this.#yetersiz(f)) return 0;
    return yuvarla(this.tabanPuan(f, ks) * f.miktar);
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {string}
   */
  aciklama(f, ks) {
    if (this.#yetersiz(f)) return `en az ${this.minMiktar} ${this.birim} gerekir → 0`;
    return super.aciklama(f, ks);
  }
}
