// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';

/**
 * Puanlanmış faaliyetlerin havuzu. Yalnızca puanlanmış faaliyetler girer;
 * puanlanmayan ya da değerlendirme dışı kalan (`degerlendirmeDisi`) faaliyet havuzda yoktur,
 * dolayısıyla hiçbir toplamda ve adet koşulunda sayılmaz.
 * Başka bir koşulda kullanılan faaliyetler `kullan` ile işaretlenir.
 */
export class Havuz {
  /**
   * @param {import('./PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   */
  constructor(liste) {
    this.liste = liste.filter((pf) => !pf.degerlendirmeDisi);
    /** @type {Set<string>} */
    this.kullanilanlar = new Set();
  }

  /**
   * Filtreye uyan faaliyetler, özgün liste sırasıyla.
   * @param {import('./Filtre.js').Filtre} filtre
   * @param {import('./Aday.js').Aday|null} aday
   * @param {{kullanilanlarDahil?: boolean}} [secenekler]
   * @returns {import('./PuanliFaaliyet.js').PuanliFaaliyet[]}
   */
  uygunlar(filtre, aday, { kullanilanlarDahil = false } = {}) {
    return this.liste.filter(
      (pf) => (kullanilanlarDahil || !this.kullanildiMi(pf.id)) && filtre.eslesir(pf, aday),
    );
  }

  /**
   * Uygun faaliyetlerin yuvarlanmış puan toplamı.
   * @param {import('./Filtre.js').Filtre} filtre
   * @param {import('./Aday.js').Aday|null} aday
   * @param {{kullanilanlarDahil?: boolean}} [secenekler]
   * @returns {number}
   */
  toplam(filtre, aday, secenekler) {
    return yuvarla(this.uygunlar(filtre, aday, secenekler).reduce((t, pf) => yuvarla(t + pf.puan), 0));
  }

  /**
   * @param {string[]} idler
   */
  kullan(idler) {
    for (const id of idler) this.kullanilanlar.add(id);
  }

  /**
   * @param {string} id
   * @returns {boolean}
   */
  kullanildiMi(id) {
    return this.kullanilanlar.has(id);
  }
}
