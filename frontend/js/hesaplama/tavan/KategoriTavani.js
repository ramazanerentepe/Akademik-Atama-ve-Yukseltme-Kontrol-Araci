// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Tavan } from './Tavan.js';

/**
 * Kapsamdaki faaliyetlerin toplamını sabit bir üst sınırla kırpar; isteğe bağlı
 * olarak yalnızca son `pencereYil` yıldaki faaliyetleri sayar.
 */
export class KategoriTavani extends Tavan {
  /**
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   ustSinir: number, pencereYil?: number|null}} alanlar
   */
  constructor({ ustSinir, pencereYil = null, ...ata }) {
    super(ata);
    this.ustSinir = ustSinir;
    this.pencereYil = pencereYil;
  }

  /** @override */
  uygula(liste, baglam) {
    let sayilacaklar = this.oncelikliKapsamdakiler(liste, baglam);
    if (this.pencereYil !== null) {
      const sinir = new Date(baglam.referansTarihi);
      sinir.setUTCFullYear(sinir.getUTCFullYear() - this.pencereYil);
      const iceridekiler = [];
      for (const pf of sayilacaklar) {
        const tarih = pf.faaliyet.tarih;
        if (tarih !== null && tarih >= sinir) {
          iceridekiler.push(pf);
        } else {
          pf.kirp(0, `${this.aciklama}: son ${this.pencereYil} yıl dışında`);
        }
      }
      sayilacaklar = iceridekiler;
    }
    this.kirp(sayilacaklar, this.ustSinir);
  }
}
