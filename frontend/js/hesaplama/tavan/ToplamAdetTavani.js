// @ts-check
import { Tavan } from './Tavan.js';

/**
 * Kapsamdaki faaliyetlerin toplam adedini (`miktar`) giriş sırasıyla `maxAdet`'e kadar
 * sayar; aşan kısmın puanını orantılı keser.
 */
export class ToplamAdetTavani extends Tavan {
  /**
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   maxAdet: number}} alanlar
   */
  constructor({ maxAdet, ...ata }) {
    super(ata);
    this.maxAdet = maxAdet;
  }

  /** @override */
  uygula(liste, baglam) {
    this.adetKirp(this.kapsamdakiler(liste, baglam), this.maxAdet);
  }
}
