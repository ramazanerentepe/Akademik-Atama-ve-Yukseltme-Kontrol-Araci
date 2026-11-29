// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiYaz } from '../sayi.js';

/**
 * Bir faaliyetin puanını hesaplama yönteminin soyut atası.
 * `ks` (kural seti) bu aşamada `faaliyetTuru(kod).puan(secenek)` ve
 * `ek1Carpani(n, sira)` sağlar.
 */
export class PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    if (new.target === PuanlamaYontemi) {
      throw new TypeError('PuanlamaYontemi soyut bir sınıftır, doğrudan oluşturulamaz');
    }
    this.parametreler = parametreler;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    throw new Error(`${this.constructor.name}.hesapla() yazılmalı`);
  }

  /**
   * Faaliyet türünün seçeneğe karşılık gelen taban puanı.
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  tabanPuan(f, ks) {
    return ks.faaliyetTuru(f.kod).puan(f.secenek);
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {string}
   */
  aciklama(f, ks) {
    return sayiYaz(this.hesapla(f, ks));
  }
}
