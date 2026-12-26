// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiYaz, yuvarla } from '../sayi.js';

/**
 * @typedef {{aday: import('../modeller/Aday.js').Aday, toplamEsik: number|null, referansTarihi: Date}} TavanBaglami
 */

/**
 * Faaliyet puanlarını kırpan tavan kurallarının soyut atası.
 */
export class Tavan {
  /**
   * `kadro` verilirse tavan yalnız o kadroda, `haricKadrolar` verilirse o kadrolar dışında uygulanır.
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   haricKadrolar?: string[]}} alanlar
   */
  constructor({ kapsam, aciklama = '', kadro = null, haricKadrolar = [] }) {
    if (new.target === Tavan) {
      throw new TypeError('Tavan soyut bir sınıftır, doğrudan oluşturulamaz');
    }
    this.kapsam = kapsam;
    this.aciklama = aciklama;
    this.kadro = kadro;
    this.haricKadrolar = haricKadrolar;
  }

  /**
   * @param {string} kadro
   * @returns {boolean}
   */
  kadrodaGecerliMi(kadro) {
    return (!this.kadro || this.kadro === kadro) && !this.haricKadrolar.includes(kadro);
  }

  /**
   * Listedeki puanlı faaliyetlerin puanlarını yerinde kırpar.
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   * @param {TavanBaglami} baglam
   * @returns {void}
   */
  uygula(liste, baglam) {
    throw new Error(`${this.constructor.name}.uygula() yazılmalı`);
  }

  /**
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   * @param {TavanBaglami} baglam
   * @returns {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]}
   */
  kapsamdakiler(liste, baglam) {
    return liste.filter((pf) => this.kapsam.eslesir(pf, baglam.aday));
  }

  /**
   * Kapsamdaki faaliyetler, toplamı sınırlayan tavanlar için. Yeniden atamada (Madde 8) yalnız son atamadan
   * sonraki faaliyetler sayıldığından onlar öne alınır; sınırı eski faaliyetler doldurmaz.
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} liste
   * @param {TavanBaglami} baglam
   * @returns {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]}
   */
  oncelikliKapsamdakiler(liste, baglam) {
    const kapsamdakiler = this.kapsamdakiler(liste, baglam);
    if (baglam.aday?.kadro !== 'DR_OGR_YENIDEN') return kapsamdakiler;
    const sayilir = (/** @type {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet} */ pf) =>
      pf.faaliyet.sonrasindaMi(baglam.aday.sonAtamaTarihi);
    return [...kapsamdakiler.filter(sayilir), ...kapsamdakiler.filter((pf) => !sayilir(pf))];
  }

  /**
   * Verilen sırayla puanları toplar; sınırı aşan faaliyeti kalan kadara, sonrakileri 0'a kırpar.
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} pfler
   * @param {number} ustSinir
   * @returns {void}
   */
  kirp(pfler, ustSinir) {
    let toplam = 0;
    for (const pf of pfler) {
      const once = pf.puan;
      const kalan = Math.max(ustSinir - toplam, 0);
      if (once > kalan) {
        pf.kirp(kalan, `${this.aciklama}: ${sayiYaz(once)} → ${sayiYaz(kalan)}`);
      }
      toplam = yuvarla(toplam + pf.puan);
    }
  }

  /**
   * Verilen sırayla `miktar` değerlerini toplar; `maxAdet`'i aşan faaliyetin puanını
   * kalan adedin miktara oranı kadar, sonrakileri 0'a kırpar. Miktarı 0 olan faaliyet
   * kapasite almaz ve kırpılmaz.
   * @protected
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} pfler
   * @param {number} maxAdet
   * @returns {void}
   */
  adetKirp(pfler, maxAdet) {
    let kalan = maxAdet;
    for (const pf of pfler) {
      const miktar = pf.faaliyet.miktar;
      if (miktar <= 0) continue;
      const once = pf.puan;
      const oran = kalan <= 0 ? 0 : Math.min(1, kalan / miktar);
      if (oran < 1) {
        const sonra = yuvarla(once * oran);
        pf.kirp(sonra, `${this.aciklama}: ${sayiYaz(once)} → ${sayiYaz(sonra)}`);
      }
      kalan = yuvarla(kalan - miktar);
    }
  }
}
