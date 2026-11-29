// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { Kosul } from './Kosul.js';

/**
 * Uygun faaliyetlerin puan toplamının en az `esik` olmasını ister.
 * `esikCarpaniBeyan` verilirse eşik, adayın o beyanındaki sayıyla çarpılır
 * (Madde 8: her atama yılı için eşik). Beyan eksik ya da geçersizse koşul sağlanmaz.
 */
export class MinPuanKosulu extends Kosul {
  /**
   * @param {ConstructorParameters<typeof Kosul>[0] & {esik: number, esikCarpaniBeyan?: string|null}} p
   */
  constructor(p) {
    super(p);
    this.esik = p.esik;
    this.esikCarpaniBeyan = p.esikCarpaniBeyan ?? null;
  }

  /**
   * Tüketen koşul yalnızca eşiğe ulaşana kadar, yüksek puandan başlayarak faaliyet alır.
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    let gerekli = this.esik;
    if (this.esikCarpaniBeyan) {
      const carpan = Number(aday?.beyan(this.esikCarpaniBeyan)) || 0;
      if (carpan <= 0) {
        return this.sonuc(this.esik, 0, [], { saglandi: false, detay: { esikCarpaniEksik: true } });
      }
      gerekli = yuvarla(this.esik * carpan);
    }
    let mevcut = 0;
    /** @type {string[]} */
    const kullanilan = [];
    for (const pf of this.adaylar(havuz, aday)) {
      mevcut = yuvarla(mevcut + pf.puan);
      kullanilan.push(pf.id);
      if (this.tuketir && mevcut >= gerekli) break;
    }
    if (this.tuketir) havuz.kullan(kullanilan);
    return this.sonuc(gerekli, mevcut, kullanilan);
  }
}
