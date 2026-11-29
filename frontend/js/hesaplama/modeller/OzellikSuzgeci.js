// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/** Süzgeç alanı → gerekçe metninde geçen ad. @type {Object<string, string>} */
const ALAN_ADLARI = { secenek: 'seçenek (dizin / tür)', durum: 'durum' };

/** @param {unknown} x */
const duzNesne = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/**
 * Faaliyet koduna göre beyan edilen seçenek ya da özellik değerini süzer. Tanım, kural setinden gelir:
 * `{ "C-2": { "secenek": ["bkciScopus"] }, "L-1": { "secenek": ["patent"], "durum": ["tescil", "ticari"] } }`.
 * `secenek` alanı faaliyetin seçeneğine, diğer alanlar `ozellikler` içindeki aynı adlı değere bakar.
 * Tanımda adı geçmeyen kodlar süzülmez; geçen kodda tüm alanlar izinli değerlerden biri olmalıdır.
 * Değerler kullanıcının beyanıdır; araç belgeyle doğrulamaz.
 */
export class OzellikSuzgeci {
  /**
   * @param {unknown} tanim
   * @throws {Error} tanım `{ kod: { alan: değer[] } }` biçiminde değilse
   */
  constructor(tanim) {
    const hata = () => new Error(`Geçersiz ozellikSuzgeci tanımı: ${JSON.stringify(tanim)}`);
    if (!duzNesne(tanim)) throw hata();
    /** @type {Map<string, [string, any[]][]>} */
    this.kurallar = new Map();
    for (const [kod, alanlar] of Object.entries(/** @type {Object<string, unknown>} */ (tanim))) {
      if (!duzNesne(alanlar)) throw hata();
      const ciftler = Object.entries(/** @type {Object<string, unknown>} */ (alanlar));
      if (ciftler.length === 0 || ciftler.some(([, d]) => !Array.isArray(d))) throw hata();
      this.kurallar.set(kod, /** @type {[string, any[]][]} */ (ciftler));
    }
  }

  /**
   * Faaliyetin süzgeçten geçmeme gerekçeleri; boşsa geçer.
   * @param {import('./Faaliyet.js').Faaliyet} faaliyet
   * @returns {string[]}
   */
  nedenler(faaliyet) {
    const kurallar = this.kurallar.get(faaliyet.kod);
    if (!kurallar) return [];
    /** @type {string[]} */
    const nedenler = [];
    for (const [alan, izinliler] of kurallar) {
      const deger = alan === 'secenek' ? faaliyet.secenek : faaliyet.ozellik(alan);
      if (!izinliler.includes(deger)) nedenler.push(`${ALAN_ADLARI[alan] ?? alan} beyanı bu koşulda sayılmıyor`);
    }
    return nedenler;
  }
}
