// @ts-check

/**
 * Bir puanlı faaliyetin bir tavan ya da koşul kapsamında sayılıp sayılmadığını belirler.
 */
export class Filtre {
  /**
   * Bilinmeyen anahtarlar yok sayılır; böylece tüm parametre nesnesi verilebilir.
   * @param {{kodlar?: string[], kategoriler?: string[], tarihSiniri?: 'doktora'|'docentlik'|null,
   *   kendiTezindenHaric?: boolean}} [secenekler]
   */
  constructor({ kodlar = [], kategoriler = [], tarihSiniri = null, kendiTezindenHaric = false } = {}) {
    this.kodlar = new Set(kodlar);
    this.kategoriler = new Set(kategoriler);
    this.tarihSiniri = tarihSiniri;
    this.kendiTezindenHaric = kendiTezindenHaric;
  }

  /**
   * Faaliyetin sayılmama gerekçeleri (tür, tarih, tez sırasıyla). Boşsa faaliyet sayılır.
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

    if (this.tarihSiniri !== null) {
      const ad = this.tarihSiniri === 'doktora' ? 'doktora' : 'doçentlik';
      if (pf.faaliyet.tarih === null) {
        nedenler.push('tarih girilmemiş');
      } else {
        const sinir = aday === null ? null : aday.sinirTarihi(this.tarihSiniri);
        if (sinir === null) {
          nedenler.push(`${ad} tarihi girilmemiş`);
        } else if (!pf.faaliyet.sonrasindaMi(sinir)) {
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
