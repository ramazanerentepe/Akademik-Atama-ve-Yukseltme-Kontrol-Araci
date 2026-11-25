// @ts-check
import { tarihCoz } from '../tarih.js';

/**
 * Başvuran adayın kadro, alan, tarih ve beyan bilgileri.
 */
export class Aday {
  /**
   * @param {{kadro: string, temelAlan: string, doktoraTarihi: Date|null,
   *   docentlikTarihi: Date|null, basvuruTarihi: Date,
   *   beyanlar: Object<string, any>}} alanlar
   */
  constructor(alanlar) {
    this.kadro = alanlar.kadro;
    this.temelAlan = alanlar.temelAlan;
    this.doktoraTarihi = alanlar.doktoraTarihi;
    this.docentlikTarihi = alanlar.docentlikTarihi;
    this.basvuruTarihi = alanlar.basvuruTarihi;
    this.beyanlar = alanlar.beyanlar;
  }

  /**
   * `kadro` ve `temelAlan` zorunludur. Tarihler `YYYY-MM-DD` metnidir (UTC gece yarısı);
   * null, undefined ve '' eksik sayılır, geçersiz tarih Error fırlatır. Başvuru tarihi
   * verilmezse bugünün tarihi (UTC gece yarısı) kullanılır.
   * @param {Object<string, any>} veri
   * @returns {Aday}
   */
  static olustur(veri) {
    for (const alan of ['kadro', 'temelAlan']) {
      if (typeof veri?.[alan] !== 'string' || veri[alan] === '') {
        throw new Error(`Aday ${alan} eksik ya da geçersiz`);
      }
    }
    const bugun = new Date().toISOString().slice(0, 10);
    return new Aday({
      kadro: veri.kadro,
      temelAlan: veri.temelAlan,
      doktoraTarihi: tarihCoz(veri.doktoraTarihi, 'doktoraTarihi'),
      docentlikTarihi: tarihCoz(veri.docentlikTarihi, 'docentlikTarihi'),
      basvuruTarihi: tarihCoz(veri.basvuruTarihi, 'basvuruTarihi') ?? new Date(bugun),
      beyanlar: veri.beyanlar ?? {},
    });
  }

  /**
   * @param {string} kod
   * @returns {any} Beyan yoksa undefined
   */
  beyan(kod) {
    return this.beyanlar[kod];
  }

  /**
   * Faaliyetlerin sayılacağı alt sınır tarihi.
   * @param {'doktora'|'docentlik'} tip
   * @returns {Date|null}
   */
  sinirTarihi(tip) {
    if (tip === 'doktora') return this.doktoraTarihi;
    if (tip === 'docentlik') return this.docentlikTarihi;
    throw new Error(`Bilinmeyen sınır tarihi tipi: ${tip}`);
  }
}
