// @ts-check

/**
 * Başlıca eser şartları: ad → kontrol ve ret metni.
 * @type {Object<string, {kontrol: (f: import('../modeller/Faaliyet.js').Faaliyet) => boolean, ret: string}>}
 */
const SARTLAR = {
  tekYazar: { kontrol: (f) => f.yazarSayisi === 1, ret: 'tek yazarlı değil' },
  danismaniIle: { kontrol: (f) => Boolean(f.ozellik('danismaniIle')), ret: 'danışmanı ile yazılmamış' },
  kProjesinden: { kontrol: (f) => Boolean(f.ozellik('kProjesinden')), ret: 'K projesinden üretilmemiş' },
  /** Tablo 2, C: başlıca eser olarak kullanılan kitap en fazla üç yazarlı olmalıdır. */
  enFazla3Yazar: { kontrol: (f) => f.yazarSayisi <= 3, ret: 'üçten fazla yazarlı' },
};

/**
 * Bir temel alan ve kadro grubu için başlıca eser olabilecek türleri ve şartlarını tanımlar.
 * Her seçenek `{ kodlar, gerekliAdet, sartlar: { herhangiBiri } }` biçimindedir.
 */
export class BaslicaEserTanimi {
  /**
   * @param {{temelAlan: string, kadroGrubu: string, secenekler: {kodlar: string[],
   *   gerekliAdet: number|null, sartlar?: {herhangiBiri?: string[]}}[]}} p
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
  }

  /**
   * Eserin türü ve şartları açısından uygunluğu. Tarih ve tez gibi filtre nedenleri burada değil
   * koşulun filtresindedir.
   * @param {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet} pf
   * @returns {{uygun: boolean, secenekIndeksi: number|null, nedenler: string[]}}
   */
  degerlendirEser(pf) {
    const indeks = this.secenekler.findIndex((s) => s.kodlar.includes(pf.kod));
    if (indeks === -1) {
      return { uygun: false, secenekIndeksi: null, nedenler: ['başlıca eser türlerinden değil'] };
    }
    const adlar = this.secenekler[indeks].sartlar?.herhangiBiri ?? [];
    if (adlar.length === 0 || adlar.some((ad) => SARTLAR[ad].kontrol(pf.faaliyet))) {
      return { uygun: true, secenekIndeksi: indeks, nedenler: [] };
    }
    return { uygun: false, secenekIndeksi: indeks, nedenler: adlar.map((ad) => SARTLAR[ad].ret) };
  }
}
