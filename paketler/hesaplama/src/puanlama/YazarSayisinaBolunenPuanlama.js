// @ts-check
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Taban puan ÷ yazar sayısı; yeni baskıda ayrıca çarpanla azaltılır (C, F kategorileri). */
export class YazarSayisinaBolunenPuanlama extends PuanlamaYontemi {
  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    const yeniBaskiCarpani = this.parametreler.yeniBaskiCarpani ?? 0.5;
    const carpan = f.ozellik('yeniBaski') ? yeniBaskiCarpani : 1;
    return yuvarla((this.tabanPuan(f, ks) / f.yazarSayisi) * carpan);
  }
}
