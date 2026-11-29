// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Filtre } from '../modeller/Filtre.js';
import { Kosul } from './Kosul.js';

/**
 * Alt koşullardan en az biri sağlanırsa sağlanmış sayılır. Tüm alt koşullar
 * değerlendirilir (kullanıcıya hepsinin durumu gösterilir); kendisi tüketmez.
 */
export class BirindenBiriKosulu extends Kosul {
  /**
   * @param {Omit<ConstructorParameters<typeof Kosul>[0], 'filtre'|'tuketir'> & {
   *   filtre?: import('../modeller/Filtre.js').Filtre, tuketir?: boolean,
   *   altKosullar: Kosul[]}} p
   */
  constructor(p) {
    super({ ...p, filtre: p.filtre ?? new Filtre(), tuketir: false });
    this.altKosullar = p.altKosullar;
  }

  /**
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    const altSonuclar = this.altKosullar.map((k) => k.degerlendir(havuz, aday));
    const saglayan = altSonuclar.find((s) => s.saglandi);
    return this.sonuc(1, saglayan === undefined ? 0 : 1, [], {
      altSonuclar,
      detay: { saglayan: saglayan === undefined ? null : saglayan.maddeNo },
    });
  }
}
