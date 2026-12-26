// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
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
    this.kirp(this.oncelikliKapsamdakiler(liste, baglam), this.oran * baglam.toplamEsik);
  }
}
