// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { KosulSonucu } from '../modeller/KosulSonucu.js';

/**
 * Bir doçentlik şartının soyut atası.
 * `tuketir` ise sağladığı faaliyetler havuzda kullanılmış işaretlenir ve sonraki
 * tüketen koşullar onları görmez; tüketmeyen koşullar tüm havuza bakar.
 * `kullanilanlarDahil` ise tüketen koşul da önceki koşulların kullandığı eserleri görür
 * (madde metni "…puanlanmamış" demiyorsa); kendi seçtiklerini yine tüketir.
 */
export class Kosul {
  /**
   * @param {{maddeNo: string, aciklama?: string, filtre: import('../modeller/Filtre.js').Filtre,
   *   tuketir?: boolean, kullanilanlarDahil?: boolean, mesajSablonu?: string|null}} p
   */
  constructor({ maddeNo, aciklama = '', filtre, tuketir = false, kullanilanlarDahil = false, mesajSablonu = null }) {
    if (new.target === Kosul) {
      throw new TypeError('Kosul soyut bir sınıftır, doğrudan oluşturulamaz');
    }
    this.maddeNo = maddeNo;
    this.aciklama = aciklama;
    this.filtre = filtre;
    this.tuketir = tuketir;
    this.kullanilanlarDahil = kullanilanlarDahil;
    this.mesajSablonu = mesajSablonu;
  }

  /**
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   * @returns {KosulSonucu}
   */
  degerlendir(havuz, aday) {
    throw new Error(`${this.constructor.name}.degerlendir() yazılmalı`);
  }

  /**
   * Koşulun görebildiği faaliyetler, puana göre azalan (eşitlikte havuz sırası korunur).
   * Tüketen ve `kullanilanlarDahil` koşulda önceden kullanılmış faaliyetler başa alınır:
   * onları saymak yeni faaliyet tüketmez, taze faaliyetler sonraki koşullara kalır.
   * @protected
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   * @returns {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]}
   */
  adaylar(havuz, aday) {
    const liste = havuz
      .uygunlar(this.filtre, aday, { kullanilanlarDahil: this.kullanilanlarDahil || !this.tuketir })
      .sort((a, b) => b.puan - a.puan);
    if (!(this.tuketir && this.kullanilanlarDahil)) return liste;
    return [
      ...liste.filter((pf) => havuz.kullanildiMi(pf.id)),
      ...liste.filter((pf) => !havuz.kullanildiMi(pf.id)),
    ];
  }

  /**
   * @protected
   * @param {number} gerekli
   * @param {number} mevcut
   * @param {string[]} [kullanilanlar]
   * @param {{saglandi?: boolean, altSonuclar?: KosulSonucu[], detay?: Object<string, any>}} [ek]
   * @returns {KosulSonucu}
   */
  sonuc(gerekli, mevcut, kullanilanlar = [], ek = {}) {
    return new KosulSonucu({
      maddeNo: this.maddeNo,
      aciklama: this.aciklama,
      gerekli,
      mevcut,
      saglandi: ek.saglandi ?? mevcut >= gerekli,
      kullanilanlar,
      altSonuclar: ek.altSonuclar ?? [],
      sablon: this.mesajSablonu,
      detay: ek.detay ?? {},
    });
  }
}
