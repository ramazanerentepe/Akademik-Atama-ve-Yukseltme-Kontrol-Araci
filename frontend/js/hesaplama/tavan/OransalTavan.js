// @ts-check
import { Tavan } from './Tavan.js';

/**
 * Kapsamdaki faaliyetlerin toplamını, kadronun toplam puan eşiğinin belirli oranıyla kırpar.
 */
export class OransalTavan extends Tavan {
  /**
   * @param {{kapsam: import('../modeller/Filtre.js').Filtre, aciklama?: string, kadro?: string|null,
   *   oran?: number}} alanlar
   */
  constructor({ oran = 0.2, ...ata }) {
    super(ata);
    this.oran = oran;
  }

  /** @override */
  uygula(liste, baglam) {
    if (baglam.toplamEsik === null || baglam.toplamEsik === undefined) return;
    this.kirp(this.kapsamdakiler(liste, baglam), this.oran * baglam.toplamEsik);
  }
}
