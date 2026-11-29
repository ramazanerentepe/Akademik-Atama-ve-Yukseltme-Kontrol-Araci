// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';

/**
 * Hesaplamanın çıktısı: koşul sonuçları, puanlı faaliyetler, uyarılar ve kullanılan kural seti sürümü.
 * Toplamlar tavanlardan sonraki `puan` değerleriyle hesaplanır.
 */
export class Rapor {
  /**
   * @param {{kosulSonuclari: import('./KosulSonucu.js').KosulSonucu[],
   *   liste: import('./PuanliFaaliyet.js').PuanliFaaliyet[],
   *   uyarilar: {faaliyetId: string|null, mesaj: string}[],
   *   kuralSeti: {id: number, versiyon: string}}} p
   */
  constructor({ kosulSonuclari, liste, uyarilar, kuralSeti }) {
    this.kosulSonuclari = kosulSonuclari;
    this.liste = liste;
    this.uyarilar = uyarilar;
    this.kuralSeti = kuralSeti;
    /** @type {Object<string, number>} */
    this.kategoriToplamlari = {};
    for (const pf of liste) {
      this.kategoriToplamlari[pf.kategori] = yuvarla((this.kategoriToplamlari[pf.kategori] ?? 0) + pf.puan);
    }
    this.genelToplam = yuvarla(liste.reduce((t, pf) => yuvarla(t + pf.puan), 0));
  }

  get tumuSaglandi() {
    return this.kosulSonuclari.length > 0 && this.kosulSonuclari.every((s) => s.saglandi);
  }

  toJSON() {
    return {
      kuralSeti: this.kuralSeti,
      genelToplam: this.genelToplam,
      tumuSaglandi: this.tumuSaglandi,
      kategoriToplamlari: this.kategoriToplamlari,
      kosulSonuclari: this.kosulSonuclari.map((s) => s.toJSON()),
      faaliyetler: this.liste.map((pf) => ({
        id: pf.id, kod: pf.kod, hamPuan: pf.hamPuan, puan: pf.puan, notlar: pf.notlar,
      })),
      uyarilar: this.uyarilar,
    };
  }
}
