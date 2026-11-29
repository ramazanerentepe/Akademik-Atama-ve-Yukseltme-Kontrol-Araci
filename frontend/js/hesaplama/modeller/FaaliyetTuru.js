// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from '../hatalar.js';

/**
 * Kural setindeki bir faaliyet türü (A-1a, E-3 …): puanlama yöntemi ve seçenek puanları.
 */
export class FaaliyetTuru {
  /**
   * @param {{kod: string, ad: string, kategori: string,
   *   yontem: import('../puanlama/PuanlamaYontemi.js').PuanlamaYontemi|null,
   *   secenekler: Array<{secenekKodu: string, etiket?: string, puan: number}>}} alanlar
   */
  constructor({ kod, ad, kategori, yontem, secenekler }) {
    this.kod = kod;
    this.ad = ad;
    this.kategori = kategori;
    this.yontem = yontem;
    this.secenekler = secenekler;
  }

  /**
   * Seçeneğin taban puanı. Seçenek verilmemişse ve tek seçenek varsa onunki.
   * @param {string|null} secenek
   * @returns {number}
   */
  puan(secenek) {
    if (secenek === null || secenek === undefined) {
      if (this.secenekler.length === 1) return this.secenekler[0].puan;
      throw new FaaliyetHatasi(`${this.kod} için seçenek gerekli`);
    }
    const bulunan = this.secenekler.find((s) => s.secenekKodu === secenek);
    if (!bulunan) {
      throw new FaaliyetHatasi(`${this.kod} için tanımsız seçenek: ${secenek}`);
    }
    return bulunan.puan;
  }
}
