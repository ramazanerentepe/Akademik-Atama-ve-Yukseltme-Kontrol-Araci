// @ts-check
import { yuvarla } from '../sayi.js';

/**
 * Puanı hesaplanmış faaliyet; tavan kırpmaları gerekçesiyle not edilir.
 */
export class PuanliFaaliyet {
  /**
   * @param {import('./Faaliyet.js').Faaliyet} faaliyet
   * @param {number} hamPuan
   */
  constructor(faaliyet, hamPuan) {
    this.faaliyet = faaliyet;
    this.hamPuan = yuvarla(hamPuan);
    this.puan = this.hamPuan;
    /** @type {string[]} */
    this.notlar = [];
  }

  get id() {
    return this.faaliyet.id;
  }

  get kod() {
    return this.faaliyet.kod;
  }

  get kategori() {
    return this.faaliyet.kategori;
  }

  /**
   * Puanı yalnızca düşürür; yükseltme denemesi yok sayılır.
   * @param {number} yeniPuan
   * @param {string} neden
   */
  kirp(yeniPuan, neden) {
    const yeni = yuvarla(yeniPuan);
    if (yeni >= this.puan) return;
    this.puan = yeni;
    this.notlar.push(neden);
  }
}
