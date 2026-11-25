// @ts-check
import { Kosul } from './Kosul.js';
import { Filtre } from '../modeller/Filtre.js';

/**
 * Kullanıcının başlıca eser olarak işaretlediği eserleri `BaslicaEserTanimi`na göre kontrol eder.
 * Araç kendiliğinden başlıca eser seçmez; uymayan işaretli eserler için ret nedenleri üretilir.
 */
export class BaslicaEserKosulu extends Kosul {
  /**
   * @param {ConstructorParameters<typeof Kosul>[0] & {adet: number,
   *   tanim: import('./BaslicaEserTanimi.js').BaslicaEserTanimi, enAzBiriSonra?: 'docentlik'|null,
   *   tekSayilan?: string[]}} p
   */
  constructor(p) {
    super(p);
    this.adet = p.adet;
    this.tanim = p.tanim;
    this.enAzBiriSonra = p.enAzBiriSonra ?? null;
    this.tekSayilan = p.tekSayilan ?? ['M-1', 'M-3'];
  }

  /**
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    const adaylar = havuz
      .uygunlar(new Filtre(), aday)
      .filter((pf) => pf.faaliyet.baslicaEser === true);

    /** @type {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} */
    const uygunlar = [];
    /** @type {{id: string, nedenler: string[]}[]} */
    const uymayanlar = [];
    for (const pf of adaylar) {
      const nedenler = [...this.filtre.nedenler(pf, aday), ...this.tanim.degerlendirEser(pf).nedenler];
      if (nedenler.length === 0) uygunlar.push(pf);
      else uymayanlar.push({ id: pf.id, nedenler });
    }

    const secimler = this.tanim.secenekler.map((secenek) => {
      const sirali = uygunlar
        .filter((pf) => secenek.kodlar.includes(pf.kod))
        .sort((a, b) => b.puan - a.puan);
      let tekGorulduMu = false;
      const sayilan = sirali.filter((pf) => {
        if (!this.tekSayilan.includes(pf.kod)) return true;
        if (tekGorulduMu) return false;
        tekGorulduMu = true;
        return true;
      });
      return { sayilan, gerekli: secenek.gerekliAdet ?? this.adet };
    });

    let secili = -1;
    for (let i = 0; i < secimler.length; i++) {
      const { sayilan, gerekli } = secimler[i];
      if (sayilan.length >= gerekli) { secili = i; break; }
      if (secili === -1 || gerekli - sayilan.length < secimler[secili].gerekli - secimler[secili].sayilan.length) {
        secili = i;
      }
    }

    let gerekli = this.adet;
    let mevcut = 0;
    let secilenler = /** @type {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} */ ([]);
    let saglandi = false;
    /** @type {Object<string, any>} */
    const detay = { secenekIndeksi: null, uymayanlar };
    if (secili !== -1) {
      const { sayilan } = secimler[secili];
      gerekli = secimler[secili].gerekli;
      mevcut = sayilan.length;
      secilenler = sayilan.slice(0, gerekli);
      saglandi = mevcut >= gerekli;
      detay.secenekIndeksi = secili;

      if (this.enAzBiriSonra !== null) {
        const sinir = aday === null ? null : aday.sinirTarihi(this.enAzBiriSonra);
        const sonra = (/** @type {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet} */ pf) =>
          pf.faaliyet.sonrasindaMi(sinir);
        if (!secilenler.some(sonra) && secilenler.length > 0) {
          const yedek = sayilan.find((pf) => !secilenler.includes(pf) && sonra(pf));
          if (yedek !== undefined) secilenler = [...secilenler.slice(0, -1), yedek];
        }
        const sonraSaglandi = secilenler.some(sonra);
        detay.enAzBiriSonraSaglandi = sonraSaglandi;
        saglandi = saglandi && sonraSaglandi;
      }
    }

    const kullanilanlar = secilenler.map((pf) => pf.id);
    if (this.tuketir) havuz.kullan(kullanilanlar);
    return this.sonuc(gerekli, mevcut, kullanilanlar, { saglandi, detay });
  }
}
