// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Tavan } from './Tavan.js';

/**
 * @typedef {{faaliyetId: string, mesaj: string, tur: string, ilgiliId: string}} Eleme
 */

/**
 * Aynı şeyin birden çok kez girilmesini yakalayıp fazlalarını puanlamadan çıkaran kuralların atası.
 * Kırpan tavanlardan farkı: elenen faaliyet listeden (dolayısıyla havuzdan) tamamen çıkarılır, hiçbir
 * koşulda sayılmaz ve gerekçesi motorun uyarılarına yazılır. Motor eleyen kuralları, kural setindeki
 * sıradan bağımsız olarak kırpan tavanlardan önce uygular.
 * @abstract
 */
export class ElemeKurali extends Tavan {
  /** Motor bu kuralları önce uygular ve dönen elemeleri uyarılara ekler. */
  get eler() {
    return true;
  }

  /**
   * Eşdeğer öğeleri gruplar (bağlantılı bileşenler: a~b ve b~c ise a, b, c tek gruptur).
   * @protected
   * @template T
   * @param {T[]} ogeler
   * @param {(a: T, b: T) => boolean} ayniMi
   * @returns {T[][]} yalnız iki ve daha çok öğeli gruplar, öğeler giriş sırasıyla
   */
  gruplar(ogeler, ayniMi) {
    const ata = ogeler.map((_, i) => i);
    /** @param {number} i @returns {number} */
    const kok = (i) => (ata[i] === i ? i : (ata[i] = kok(ata[i])));
    for (let i = 0; i < ogeler.length; i++) {
      for (let j = i + 1; j < ogeler.length; j++) {
        if (ayniMi(ogeler[i], ogeler[j])) ata[kok(j)] = kok(i);
      }
    }
    /** @type {Map<number, T[]>} */
    const harita = new Map();
    ogeler.forEach((o, i) => {
      const k = kok(i);
      harita.set(k, [...(harita.get(k) ?? []), o]);
    });
    return [...harita.values()].filter((g) => g.length > 1);
  }

  /**
   * Gruptan tutulacak faaliyet: puanı en yüksek olan; eşitlikte listede önce gelen (deterministik).
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} grup
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   */
  tutulan(grup, liste) {
    return grup.reduce((en, pf) =>
      pf.puan > en.puan || (pf.puan === en.puan && liste.indexOf(pf) < liste.indexOf(en)) ? pf : en);
  }

  /**
   * Elemeleri listedeki sıraya dizer ve elenenleri listeden yerinde çıkarır.
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   * @param {{pf: import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet, eleme: Eleme}[]} elenenler
   * @returns {Eleme[]}
   */
  cikar(liste, elenenler) {
    const sirali = [...elenenler].sort((a, b) => liste.indexOf(a.pf) - liste.indexOf(b.pf));
    const kume = new Set(sirali.map((e) => e.pf));
    liste.splice(0, liste.length, ...liste.filter((pf) => !kume.has(pf)));
    return sirali.map((e) => e.eleme);
  }

  /**
   * @override
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   * @param {import('./Tavan.js').TavanBaglami} baglam
   * @returns {Eleme[]}
   */
  uygula(liste, baglam) {
    throw new Error(`${this.constructor.name}.uygula() yazılmalı`);
  }
}
