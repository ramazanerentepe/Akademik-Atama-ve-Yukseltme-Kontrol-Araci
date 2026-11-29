// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiYaz, yuvarla } from '../sayi.js';

const VARSAYILAN_SABLON = 'Bu koşul için {gerekli} gerekmektedir, mevcut değeriniz {mevcut}.';

/**
 * Bir koşulun değerlendirme çıktısı.
 */
export class KosulSonucu {
  /**
   * @param {{maddeNo: string, aciklama: string, gerekli: number, mevcut: number, saglandi: boolean,
   *   kullanilanlar?: string[], altSonuclar?: KosulSonucu[], sablon?: string|null,
   *   detay?: Object<string, any>}} p
   */
  constructor({
    maddeNo, aciklama, gerekli, mevcut, saglandi,
    kullanilanlar = [], altSonuclar = [], sablon = null, detay = {},
  }) {
    this.maddeNo = maddeNo;
    this.aciklama = aciklama;
    this.gerekli = gerekli;
    this.mevcut = mevcut;
    this.saglandi = saglandi;
    /** Koşulda sayılan faaliyetlerin kimlikleri. */
    this.kullanilanlar = kullanilanlar;
    this.altSonuclar = altSonuclar;
    this.sablon = sablon;
    this.detay = detay;
  }

  get eksik() {
    return this.saglandi ? 0 : Math.max(0, yuvarla(this.gerekli - this.mevcut));
  }

  /**
   * Sağlanmayan koşul için kullanıcıya gösterilecek mesaj; sağlandıysa boş.
   * @returns {string}
   */
  mesaj() {
    if (this.saglandi) return '';
    return (this.sablon ?? VARSAYILAN_SABLON)
      .replaceAll('{gerekli}', sayiYaz(this.gerekli))
      .replaceAll('{mevcut}', sayiYaz(this.mevcut))
      .replaceAll('{eksik}', sayiYaz(this.eksik));
  }

  toJSON() {
    return {
      maddeNo: this.maddeNo,
      aciklama: this.aciklama,
      gerekli: this.gerekli,
      mevcut: this.mevcut,
      saglandi: this.saglandi,
      eksik: this.eksik,
      mesaj: this.mesaj(),
      kullanilanlar: this.kullanilanlar,
      detay: this.detay,
      altSonuclar: this.altSonuclar.map((s) => s.toJSON()),
    };
  }
}
