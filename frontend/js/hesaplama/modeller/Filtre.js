// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { OzellikSuzgeci } from './OzellikSuzgeci.js';

/** Tarih sınırı → gerekçe metinlerinde geçen ad. @type {Object<string, string>} */
const TARIH_SINIRI_ADLARI = { doktora: 'doktora', docentlik: 'doçentlik', sonAtama: 'son atama' };

/**
 * Unvan tarihleri: unvanın alındığı gün yayımlanan eser "unvanı aldıktan sonra" sayılır (Madde 11a, 13a).
 * Son atama tarihi (Madde 8) unvan tarihi değildir; faaliyet bu tarihten kesin olarak sonra olmalıdır.
 */
const UNVAN_SINIRLARI = new Set(['doktora', 'docentlik']);

/**
 * Bir puanlı faaliyetin bir tavan ya da koşul kapsamında sayılıp sayılmadığını belirler.
 */
export class Filtre {
  /**
   * Bilinmeyen anahtarlar yok sayılır; böylece tüm parametre nesnesi verilebilir.
   * `ozellikSuzgeci` verilirse adı geçen kodlarda beyan edilen seçenek / özellik de aranır
   * (ör. "C-2 (BKCI, Scopus)": `{ "C-2": { "secenek": ["bkciScopus"] } }`, bkz. OzellikSuzgeci).
   * @param {{kodlar?: string[], kategoriler?: string[], tarihSiniri?: 'doktora'|'docentlik'|'sonAtama'|null,
   *   kendiTezindenHaric?: boolean, ozellikSuzgeci?: Object<string, Object<string, any[]>>|null}} [secenekler]
   */
  constructor({ kodlar = [], kategoriler = [], tarihSiniri = null, kendiTezindenHaric = false, ozellikSuzgeci = null } = {}) {
    this.kodlar = new Set(kodlar);
    this.kategoriler = new Set(kategoriler);
    this.tarihSiniri = tarihSiniri;
    this.kendiTezindenHaric = kendiTezindenHaric;
    this.ozellikSuzgeci = ozellikSuzgeci === null || ozellikSuzgeci === undefined ? null : new OzellikSuzgeci(ozellikSuzgeci);
  }

  /**
   * Faaliyetin sayılmama gerekçeleri (tür, beyan süzgeci, tarih, tez sırasıyla). Boşsa faaliyet sayılır.
   * `aday` yalnızca `tarihSiniri` varsa kullanılır; yoksa null olabilir.
   * @param {import('./PuanliFaaliyet.js').PuanliFaaliyet} pf
   * @param {import('./Aday.js').Aday|null} aday
   * @returns {string[]}
   */
  nedenler(pf, aday) {
    /** @type {string[]} */
    const nedenler = [];

    const turSiniri = this.kodlar.size > 0 || this.kategoriler.size > 0;
    if (turSiniri && !this.kodlar.has(pf.kod) && !this.kategoriler.has(pf.kategori)) {
      nedenler.push('türü bu koşulda sayılmıyor');
    }

    if (this.ozellikSuzgeci !== null) nedenler.push(...this.ozellikSuzgeci.nedenler(pf.faaliyet));

    if (this.tarihSiniri !== null) {
      const ad = TARIH_SINIRI_ADLARI[this.tarihSiniri];
      if (pf.faaliyet.tarih === null) {
        nedenler.push('tarih girilmemiş');
      } else {
        const sinir = aday === null ? null : aday.sinirTarihi(this.tarihSiniri);
        if (sinir === null) {
          nedenler.push(`${ad} tarihi girilmemiş`);
        } else if (!pf.faaliyet.sonrasindaMi(sinir, { ayniGunDahil: UNVAN_SINIRLARI.has(this.tarihSiniri) })) {
          nedenler.push(`${ad} tarihinden önce`);
        }
      }
    }

    if (this.kendiTezindenHaric && pf.faaliyet.ozellik('kendiTezinden')) {
      nedenler.push('kendi tezinden üretilmiş');
    }

    return nedenler;
  }

  /**
   * @param {import('./PuanliFaaliyet.js').PuanliFaaliyet} pf
   * @param {import('./Aday.js').Aday|null} aday
   * @returns {boolean}
   */
  eslesir(pf, aday) {
    return this.nedenler(pf, aday).length === 0;
  }
}
