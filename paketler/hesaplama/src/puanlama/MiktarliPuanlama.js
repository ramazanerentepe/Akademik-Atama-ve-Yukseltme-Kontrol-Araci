// @ts-check
import { yuvarla } from '../sayi.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/** Taban puan × miktar (G, H-1, K-6, N, O, S). `birim` yalnızca bilgi amaçlıdır (ör. 'atıf'); hesaplamada kullanılmaz. */
export class MiktarliPuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} [parametreler] */
  constructor(parametreler = {}) {
    super(parametreler);
    this.birim = parametreler.birim ?? 'adet';
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    return yuvarla(this.tabanPuan(f, ks) * f.miktar);
  }
}
