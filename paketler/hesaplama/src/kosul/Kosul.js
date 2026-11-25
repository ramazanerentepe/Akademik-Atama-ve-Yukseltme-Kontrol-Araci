// @ts-check
import { KosulSonucu } from '../modeller/KosulSonucu.js';

/**
 * Bir doçentlik şartının soyut atası.
 * `tuketir` ise sağladığı faaliyetler havuzda kullanılmış işaretlenir ve sonraki
 * tüketen koşullar onları görmez; tüketmeyen koşullar tüm havuza bakar.
 */
export class Kosul {
  /**
   * @param {{maddeNo: string, aciklama?: string, filtre: import('../modeller/Filtre.js').Filtre,
   *   tuketir?: boolean, mesajSablonu?: string|null}} p
   */
  constructor({ maddeNo, aciklama = '', filtre, tuketir = false, mesajSablonu = null }) {
    if (new.target === Kosul) {
      throw new TypeError('Kosul soyut bir sınıftır, doğrudan oluşturulamaz');
    }
    this.maddeNo = maddeNo;
    this.aciklama = aciklama;
    this.filtre = filtre;
    this.tuketir = tuketir;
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
   * @protected
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   * @returns {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]}
   */
  adaylar(havuz, aday) {
    return havuz
      .uygunlar(this.filtre, aday, { kullanilanlarDahil: !this.tuketir })
      .sort((a, b) => b.puan - a.puan);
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
