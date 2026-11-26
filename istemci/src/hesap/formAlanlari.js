// @ts-check
import { etiket } from './etiketler.js';

/**
 * @typedef {{ deger: string, etiket: string }} AlanSecenegi
 * @typedef {{
 *   ad: string, etiket: string, tip: 'metin'|'sayi'|'tarih'|'secim'|'onay', zorunlu: boolean,
 *   secenekler?: AlanSecenegi[], min?: number, max?: number, yardim?: string,
 *   kosul?: (faaliyet: any) => boolean,
 * }} Alan
 */

/** Kadrodan başlıca eser kuralı grubu. */
const KADRO_GRUBU = {
  DR_OGR_UYESI: 'DR_OGR',
  DR_OGR_YENIDEN: 'DR_OGR',
  DOCENT: 'DOC_PROF',
  PROFESOR: 'DOC_PROF',
};

/** Başlıca eser şart onaylarının kadro grubuna göre etiketleri (Madde 6). */
const SART_ETIKETLERI = {
  danismaniIle: {
    DR_OGR: 'Kendi lisansüstü tezimden, danışmanımla birlikte',
    DOC_PROF: 'Danışmanlığını yaptığım öğrenci(ler) ile birlikte',
  },
  kProjesinden: {
    DR_OGR: 'Bursiyer, araştırmacı ya da yürütücü olduğum K projesinden',
    DOC_PROF: 'Yürütücüsü olduğum K projesinden',
  },
};

/** @param {any} d */
const bos = (d) => d === undefined || d === null || d === '';

/**
 * Faaliyet kaydından `ozellikler.rol` gibi noktalı yolla değer okur.
 * @param {any} faaliyet
 * @param {string} ad
 * @returns {any}
 */
export function alanOku(faaliyet, ad) {
  return ad.split('.').reduce((nesne, anahtar) => nesne?.[anahtar], faaliyet);
}

/**
 * Alan değeri yazılmış yeni bir faaliyet kaydı döner. Sayı alanları `Number` olur
 * (boş girdi → `undefined`), yazar alanları tam sayıdır, onay alanları boolean olur.
 * @param {any} faaliyet
 * @param {Alan} alan
 * @param {any} ham girdi değeri
 * @returns {any}
 */
export function alanYaz(faaliyet, alan, ham) {
  let deger = ham;
  if (alan.tip === 'sayi') {
    deger = bos(ham) || Number.isNaN(Number(ham)) ? undefined : Number(ham);
    if (deger !== undefined && (alan.ad === 'yazarSayisi' || alan.ad === 'yazarSirasi')) {
      deger = Math.trunc(deger);
    }
  } else if (alan.tip === 'onay') {
    deger = Boolean(ham);
  }
  const yol = alan.ad.split('.');
  const kopya = { ...faaliyet };
  let imlec = kopya;
  for (const anahtar of yol.slice(0, -1)) {
    imlec[anahtar] = { ...(imlec[anahtar] ?? {}) };
    imlec = imlec[anahtar];
  }
  imlec[yol[yol.length - 1]] = deger;
  return kopya;
}

/**
 * Türe ve kadroya göre faaliyet formunun alanlarını kurar.
 * @param {any} tur kural setindeki faaliyet türü
 * @param {any} kuralSetiVeri kural seti JSON'u
 * @param {string} [kadro] seçili kadro; başlıca eser kuralları kadro grubuna göre süzülür
 * @returns {Alan[]}
 */
export function formAlanlari(tur, kuralSetiVeri, kadro) {
  const p = tur.yontemParametreleri ?? {};
  /** @type {Alan[]} */
  const alanlar = [{ ad: 'baslik', etiket: 'Başlık', tip: 'metin', zorunlu: true }];

  if ((tur.secenekler ?? []).length > 1) {
    alanlar.push({
      ad: 'secenek',
      etiket: 'Seçenek',
      tip: 'secim',
      zorunlu: true,
      secenekler: tur.secenekler.map((/** @type {any} */ s) => ({ deger: s.secenekKodu, etiket: s.etiket })),
    });
  }

  const yazarAlanlari = () => {
    alanlar.push(
      { ad: 'yazarSayisi', etiket: 'Yazar sayısı', tip: 'sayi', zorunlu: true, min: 1 },
      { ad: 'yazarSirasi', etiket: 'Yazar sıranız', tip: 'sayi', zorunlu: true, min: 1 },
    );
  };

  switch (tur.puanlamaYontemi) {
    case 'YAZAR_CARPANLI':
      yazarAlanlari();
      break;
    case 'YAZAR_BOLUMLU':
      yazarAlanlari();
      alanlar.push({ ad: 'ozellikler.yeniBaski', etiket: 'Yeni baskı', tip: 'onay', zorunlu: false });
      break;
    case 'MIKTARLI': {
      const birim = etiket('birim', p.birim);
      /** @type {Alan} */
      const alan = { ad: 'miktar', etiket: `Miktar (${birim})`, tip: 'sayi', zorunlu: true, min: 0 };
      if (p.minMiktar !== undefined) alan.yardim = `En az ${p.minMiktar} ${birim} olmalıdır`;
      alanlar.push(alan);
      break;
    }
    case 'ROL':
      alanlar.push({
        ad: 'ozellikler.rol',
        etiket: 'Rol',
        tip: 'secim',
        zorunlu: true,
        secenekler: Object.keys(p.roller ?? {}).map((anahtar) => ({ deger: anahtar, etiket: etiket('rol', anahtar) })),
      });
      alanlar.push({
        ad: 'miktar',
        etiket: 'Süre (ay)',
        tip: 'sayi',
        zorunlu: true,
        min: 0,
        kosul: (f) => f.ozellikler?.rol === 'bursiyer',
      });
      break;
    case 'DURUM_CARPANLI':
      alanlar.push({
        ad: 'ozellikler.durum',
        etiket: 'Durum',
        tip: 'secim',
        zorunlu: true,
        secenekler: Object.keys(p.carpanlar ?? {}).map((anahtar) => ({
          deger: anahtar,
          etiket: etiket('durum', anahtar),
        })),
      });
      break;
    case 'EKIP':
      alanlar.push({ ad: 'ozellikler.ekip', etiket: 'Ekip çalışması', tip: 'onay', zorunlu: false });
      break;
    case 'SECENEKLI':
      if (p.ikinciDanismanCarpani < 1) {
        alanlar.push({ ad: 'ozellikler.ikinciDanisman', etiket: 'İkinci danışmanım', tip: 'onay', zorunlu: false });
      }
      break;
    default:
      break;
  }

  alanlar.push({ ad: 'tarih', etiket: 'Tarih', tip: 'tarih', zorunlu: false });
  alanlar.push({
    ad: 'ozellikler.kendiTezinden',
    etiket: 'Kendi lisansüstü tezimden',
    tip: 'onay',
    zorunlu: false,
  });

  alanlar.push(...baslicaEserAlanlari(tur.kod, kuralSetiVeri, kadro));
  return alanlar;
}

/**
 * Başlıca eser kutusu ve şart onayları; yalnızca kod `baslicaEserKurallari`'nda geçiyorsa.
 * @param {string} kod
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @returns {Alan[]}
 */
function baslicaEserAlanlari(kod, kuralSetiVeri, kadro) {
  const grup = /** @type {Object<string, string>} */ (KADRO_GRUBU)[kadro ?? ''];
  const kurallar = (kuralSetiVeri?.baslicaEserKurallari ?? []).filter(
    (/** @type {any} */ r) => r.faaliyetKodlari.includes(kod) && (!grup || r.kadroGrubu === grup),
  );
  if (kurallar.length === 0) return [];

  /** @type {Alan[]} */
  const alanlar = [{ ad: 'baslicaEser', etiket: 'Başlıca eser olarak kullan', tip: 'onay', zorunlu: false }];
  const sartlar = new Set(kurallar.flatMap((/** @type {any} */ r) => r.sartlar?.herhangiBiri ?? []));
  for (const ad of /** @type {const} */ (['danismaniIle', 'kProjesinden'])) {
    if (!sartlar.has(ad)) continue;
    alanlar.push({
      ad: `ozellikler.${ad}`,
      etiket: SART_ETIKETLERI[ad][/** @type {'DR_OGR'|'DOC_PROF'} */ (grup ?? 'DR_OGR')],
      tip: 'onay',
      zorunlu: false,
      kosul: (f) => Boolean(f.baslicaEser),
    });
  }
  return alanlar;
}

/**
 * Faaliyet kaydını alanlara göre doğrular. Hata yoksa `{}` döner.
 * @param {any} faaliyet
 * @param {Alan[]} alanlar
 * @returns {Object<string, string>}
 */
export function faaliyetDogrula(faaliyet, alanlar) {
  /** @type {Object<string, string>} */
  const hatalar = {};
  for (const alan of alanlar) {
    if (alan.kosul && !alan.kosul(faaliyet)) continue;
    if (alan.zorunlu && bos(alanOku(faaliyet, alan.ad))) hatalar[alan.ad] = 'Bu alan zorunludur';
  }
  const sayi = faaliyet.yazarSayisi;
  const sira = faaliyet.yazarSirasi;
  if (!hatalar.yazarSirasi && !bos(sayi) && !bos(sira) && sira > sayi) {
    hatalar.yazarSirasi = 'Sıranız yazar sayısından büyük olamaz';
  }
  if (!hatalar.miktar && !bos(faaliyet.miktar) && faaliyet.miktar < 0) {
    hatalar.miktar = 'Negatif olamaz';
  }
  return hatalar;
}
