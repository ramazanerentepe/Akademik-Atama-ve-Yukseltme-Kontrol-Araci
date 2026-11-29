// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Filtre } from '../modeller/Filtre.js';
import { Kosul } from './Kosul.js';

/**
 * Adayın beyanına bakan koşul; faaliyet havuzunu kullanmaz ve hiçbir zaman tüketmez.
 * `beklenen.min` sayısal alt sınır, `beklenen.esit` birebir eşitlik ister.
 * `beklenen.alternatif` beyanı `esit` değerindeyse `min` yerine `alternatif.min` geçerlidir.
 */
export class BeyanKosulu extends Kosul {
  /**
   * @param {Omit<ConstructorParameters<typeof Kosul>[0], 'filtre'|'tuketir'> & {
   *   filtre?: import('../modeller/Filtre.js').Filtre, beyanKodu: string,
   *   beklenen: {min?: number, esit?: any,
   *     alternatif?: {beyanKodu: string, esit: any, min: number}}}} p
   */
  constructor(p) {
    super({ ...p, filtre: p.filtre ?? new Filtre(), tuketir: false });
    this.beyanKodu = p.beyanKodu;
    this.beklenen = p.beklenen;
  }

  /**
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    const deger = aday === null ? undefined : aday.beyan(this.beyanKodu);
    const { min, esit, alternatif } = this.beklenen;
    const detay = { beyanKodu: this.beyanKodu, deger };

    if (min !== undefined) {
      const alternatifGecerli = alternatif !== undefined && aday !== null
        && aday.beyan(alternatif.beyanKodu) === alternatif.esit;
      const gerekli = alternatifGecerli ? alternatif.min : min;
      const sayi = Number(deger);
      return this.sonuc(gerekli, Number.isFinite(sayi) ? sayi : 0, [], { detay });
    }
    return this.sonuc(1, deger !== undefined && deger === esit ? 1 : 0, [], { detay });
  }
}
