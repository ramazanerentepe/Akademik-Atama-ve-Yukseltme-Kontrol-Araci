// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Tavan } from './Tavan.js';

const TARIHSIZ = 'tarihsiz';

/**
 * Kapsamdaki faaliyetleri takvim yılına göre gruplar; her yılda giriş sırasıyla
 * `maxAdet`'e kadar sayar. Tarihsiz faaliyetler tek bir grupta toplanır.
 */
export class DonemselAdetTavani extends Tavan {
  /**
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   maxAdet: number, donem?: 'yil'}} alanlar
   */
  constructor({ maxAdet, donem = 'yil', ...ata }) {
    super(ata);
    if (donem !== 'yil') {
      throw new Error(`Desteklenmeyen dönem: ${donem}`);
    }
    this.maxAdet = maxAdet;
    this.donem = donem;
  }

  /** @override */
  uygula(liste, baglam) {
    /** @type {Map<string|number, import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]>} */
    const gruplar = new Map();
    for (const pf of this.kapsamdakiler(liste, baglam)) {
      const tarih = pf.faaliyet.tarih;
      const anahtar = tarih === null ? TARIHSIZ : tarih.getUTCFullYear();
      const grup = gruplar.get(anahtar);
      if (grup) grup.push(pf);
      else gruplar.set(anahtar, [pf]);
    }
    for (const grup of gruplar.values()) {
      this.adetKirp(grup, this.maxAdet);
    }
  }
}
