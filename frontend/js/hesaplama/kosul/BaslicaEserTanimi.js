// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { OzellikSuzgeci } from '../modeller/OzellikSuzgeci.js';

/**
 * Başlıca eser şartları: ad → kontrol ve ret metni. Hepsi kullanıcının beyanına dayanır.
 * @type {Object<string, {kontrol: (f: import('../modeller/Faaliyet.js').Faaliyet) => boolean, ret: string}>}
 */
const SARTLAR = {
  tekYazar: { kontrol: (f) => f.yazarSayisi === 1, ret: 'tek yazarlı değil' },
  danismaniIle: { kontrol: (f) => Boolean(f.ozellik('danismaniIle')), ret: 'danışmanı ile yazılmamış' },
  kProjesinden: { kontrol: (f) => Boolean(f.ozellik('kProjesinden')), ret: 'K projesinden üretilmemiş' },
  /** Tablo 2, C: başlıca eser olarak kullanılan kitap en fazla üç yazarlı olmalıdır. */
  enFazla3Yazar: { kontrol: (f) => f.yazarSayisi <= 3, ret: 'üçten fazla yazarlı' },
  /**
   * Madde 6, Mimarlık / Sosyal / Sağlık 1.3 (s. 5): "Makalenin yazarlarından ilk sırada yer alan yazar".
   * Metin yazar sırasından söz ettiği için formdaki yazar sırası beyanı (1) yeterlidir; ayrı onay yoktur.
   */
  ilkYazar: { kontrol: (f) => f.yazarSirasi === 1, ret: 'ilk sırada yazar değil' },
  /**
   * Madde 6, patent şıkkı (s. 4–5): "tek isimli patent". L türlerinde yazar sayısı sorulmadığından
   * "tek isimli" ayrı bir onay beyanıdır (`ozellikler.tekIsimli`).
   */
  tekIsimli: { kontrol: (f) => f.ozellik('tekIsimli') === true, ret: 'tek isimli patent değil' },
};

/**
 * Bir temel alan ve kadro grubu için başlıca eser olabilecek türleri ve şartlarını tanımlar.
 * Her seçenek `{ kodlar, gerekliAdet, sartlar: { herhangiBiri, ozellikSuzgeci } }` biçimindedir:
 * `herhangiBiri` şartlarından biri, `ozellikSuzgeci` (bkz. OzellikSuzgeci) ise tümüyle sağlanmalıdır.
 * Bir kod birden çok seçenekte geçebilir (ör. tek isimli patent / çok isimli iki patent); eser, şartlarını
 * sağladığı her seçenekte sayılır.
 */
export class BaslicaEserTanimi {
  /**
   * @param {{temelAlan: string, kadroGrubu: string, secenekler: {kodlar: string[],
   *   gerekliAdet: number|null, sartlar?: {herhangiBiri?: string[], ozellikSuzgeci?: Object<string, any>}}[]}} p
   */
  constructor({ temelAlan, kadroGrubu, secenekler }) {
    for (const secenek of secenekler) {
      for (const ad of secenek.sartlar?.herhangiBiri ?? []) {
        if (!Object.hasOwn(SARTLAR, ad)) throw new Error(`Bilinmeyen başlıca eser şartı: ${ad}`);
      }
    }
    this.temelAlan = temelAlan;
    this.kadroGrubu = kadroGrubu;
    this.secenekler = secenekler;
    /** @type {(OzellikSuzgeci|null)[]} */
    this.suzgecler = secenekler.map((s) =>
      s.sartlar?.ozellikSuzgeci === undefined || s.sartlar?.ozellikSuzgeci === null
        ? null : new OzellikSuzgeci(s.sartlar.ozellikSuzgeci));
  }

  /**
   * Eserin `indeks` numaralı seçeneğe göre ret nedenleri (tür dahil); boşsa o seçenekte sayılır.
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet} pf
   * @param {number} indeks
   * @returns {string[]}
   */
  secenekNedenleri(pf, indeks) {
    const secenek = this.secenekler[indeks];
    if (!secenek.kodlar.includes(pf.kod)) return ['başlıca eser türlerinden değil'];
    const nedenler = this.suzgecler[indeks]?.nedenler(pf.faaliyet) ?? [];
    const adlar = secenek.sartlar?.herhangiBiri ?? [];
    if (adlar.length > 0 && !adlar.some((ad) => SARTLAR[ad].kontrol(pf.faaliyet))) {
      nedenler.push(...adlar.map((ad) => SARTLAR[ad].ret));
    }
    return nedenler;
  }

  /**
   * Eserin türü ve şartları açısından uygunluğu: kodun geçtiği seçeneklerden birinde şartlar sağlanıyorsa
   * uygundur (`secenekIndeksi` ilk uyan seçenek); hiçbirinde sağlanmıyorsa tüm ret nedenleri sırayla,
   * yinelenmeden döner. Tarih ve tez gibi filtre nedenleri burada değil koşulun filtresindedir.
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet} pf
   * @returns {{uygun: boolean, secenekIndeksi: number|null, nedenler: string[]}}
   */
  degerlendirEser(pf) {
    const indeksler = this.secenekler.flatMap((s, i) => (s.kodlar.includes(pf.kod) ? [i] : []));
    if (indeksler.length === 0) {
      return { uygun: false, secenekIndeksi: null, nedenler: ['başlıca eser türlerinden değil'] };
    }
    /** @type {string[]} */
    const nedenler = [];
    for (const i of indeksler) {
      const n = this.secenekNedenleri(pf, i);
      if (n.length === 0) return { uygun: true, secenekIndeksi: i, nedenler: [] };
      for (const neden of n) if (!nedenler.includes(neden)) nedenler.push(neden);
    }
    return { uygun: false, secenekIndeksi: indeksler[0], nedenler };
  }
}
