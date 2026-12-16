// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Tavan } from './Tavan.js';
import { sayiYaz } from '../sayi.js';

/**
 * Kapsamdaki faaliyetleri bir özellik değerine (ör. toplantı) göre gruplar; her grupta
 * puanı en yüksek `maxAdet` faaliyet değerlendirilir; diğerleri değerlendirme dışı kalır
 * (0 puan, adet koşullarında da sayılmaz). Özellik değeri olmayan faaliyetler sınırlanmaz.
 */
export class GrupAdetTavani extends Tavan {
  /**
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   grupAlani?: string, maxAdet?: number}} alanlar
   */
  constructor({ grupAlani = 'toplanti', maxAdet = 2, ...ata }) {
    super(ata);
    this.grupAlani = grupAlani;
    this.maxAdet = maxAdet;
  }

  /** @override */
  uygula(liste, baglam) {
    /** @type {Map<any, import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]>} */
    const gruplar = new Map();
    for (const pf of this.kapsamdakiler(liste, baglam)) {
      const deger = pf.faaliyet.ozellik(this.grupAlani);
      if (deger === undefined || deger === null || deger === '') continue;
      const grup = gruplar.get(deger);
      if (grup) grup.push(pf);
      else gruplar.set(deger, [pf]);
    }
    for (const grup of gruplar.values()) {
      // Array.prototype.sort kararlıdır: eşit puanda giriş sırası korunur.
      const sirali = [...grup].sort((a, b) => b.puan - a.puan);
      for (const pf of sirali.slice(this.maxAdet)) {
        pf.disla(`${this.aciklama}: ${sayiYaz(pf.puan)} → 0`);
      }
    }
  }
}
