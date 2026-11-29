// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Kosul } from './Kosul.js';

/**
 * Uygun faaliyet sayısının en az `adet` olmasını ister. `altSart` verilirse
 * uygun faaliyetler içinde `altSart.kodlar` kodlu en az `altSart.adet` faaliyet de aranır.
 */
export class MinAdetKosulu extends Kosul {
  /**
   * @param {ConstructorParameters<typeof Kosul>[0] & {adet: number,
   *   altSart?: {kodlar: string[], adet: number}|null}} p
   */
  constructor(p) {
    super(p);
    this.adet = p.adet;
    this.altSart = p.altSart ?? null;
  }

  /**
   * Tüketen koşulda önce alt şarta uyan en yüksek puanlılar, sonra kalanlar puana göre
   * `adet`e tamamlanır; yalnızca seçilenler tüketilir.
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    const adaylar = this.adaylar(havuz, aday);
    let secilen = adaylar;
    if (this.tuketir) {
      const altKodlar = this.altSart === null ? [] : this.altSart.kodlar;
      const altAdet = this.altSart === null ? 0 : this.altSart.adet;
      const once = adaylar.filter((pf) => altKodlar.includes(pf.kod)).slice(0, altAdet);
      const kalan = adaylar.filter((pf) => !once.includes(pf));
      secilen = [...once, ...kalan.slice(0, Math.max(0, this.adet - once.length))];
    }
    const kullanilan = secilen.map((pf) => pf.id);
    if (this.tuketir) havuz.kullan(kullanilan);

    let saglandi = secilen.length >= this.adet;
    /** @type {Object<string, any>} */
    let detay = {};
    if (this.altSart !== null) {
      const altMevcut = adaylar.filter((pf) => this.altSart.kodlar.includes(pf.kod)).length;
      detay = { altSartGerekli: this.altSart.adet, altSartMevcut: altMevcut };
      saglandi = saglandi && altMevcut >= this.altSart.adet;
    }
    return this.sonuc(this.adet, secilen.length, kullanilan, { saglandi, detay });
  }
}
