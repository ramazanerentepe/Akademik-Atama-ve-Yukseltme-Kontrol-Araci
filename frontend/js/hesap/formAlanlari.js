// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { etiket } from './etiketler.js';
import { gecmisSiniri, tarihHatasi } from './tarihSinirlari.js';

/**
 * @typedef {{ deger: string, etiket: string }} AlanSecenegi
 * @typedef {{
 *   ad: string, etiket: string, tip: 'metin'|'sayi'|'tarih'|'secim'|'onay', zorunlu: boolean,
 *   secenekler?: AlanSecenegi[], min?: number, max?: number, yardim?: string,
 *   kosul?: (faaliyet: any) => boolean, sinir?: (aday: any) => import('./tarihSinirlari.js').TarihSiniri,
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

/** Beyana dayanan alanların yardım metinlerinde yinelenen not. */
export const BELGE_NOTU = 'Beyanınıza dayanır, belge kontrolü yapılmaz.';

/** Başlıca eser şart onaylarından kadro grubuna göre değişmeyenler. */
const SABIT_SART_ALANLARI = {
  tekIsimli: {
    etiket: 'Tek isimli patent (buluş sahibi yalnızca benim)',
    yardim: 'Tescilli tek isimli patent tek başına başlıca eserdir; çok isimli patentlerden en az iki tane gerekir (Madde 6).',
  },
};

/** @param {any} d */
const bos = (d) => d === undefined || d === null || (typeof d === 'string' && d.trim() === '');

/** Formda istenebilecek en çok jüri / komite üyesi adı (panelden girilen sayı formu taşırmasın). */
const EN_COK_JURI_UYESI = 10;

/**
 * Türde istenen jüri / komite üyesi sayısı (kural setindeki `juriUyeSayisi`, seçeneğe göre). Tanım yoksa 0.
 * @param {any} tur
 * @param {string|null|undefined} secenek
 * @returns {number}
 */
function juriUyeSayisi(tur, secenek) {
  const secenekler = tur.secenekler ?? [];
  const kod = secenek ?? (secenekler.length === 1 ? secenekler[0].secenekKodu : null);
  const sayi = Number(tur.yontemParametreleri?.juriUyeSayisi?.[kod ?? ''] ?? 0);
  return Math.min(Math.max(Math.trunc(sayi) || 0, 0), EN_COK_JURI_UYESI);
}

/**
 * Faaliyet kaydındaki jüri / komite üyesi adları, sırasıyla; istenen sayıdan fazlası (seçenek değiştiyse kalan
 * eski adlar) alınmaz.
 * @param {any} faaliyet
 * @param {any} tur
 * @returns {string[]}
 */
export function juriUyeleri(faaliyet, tur) {
  return Array.from({ length: tur ? juriUyeSayisi(tur, faaliyet.secenek) : 0 }, (_, i) => faaliyet.ozellikler?.[`juriUyesi${i + 1}`])
    .filter((ad) => typeof ad === 'string' && ad.trim() !== '')
    .map((ad) => ad.trim());
}

/**
 * Jüri / komite üyeliğinde üyelerin adları: seçenek belli olunca o kadar ad alanı açılır, hepsi zorunludur.
 * @param {any} tur
 * @returns {Alan[]}
 */
function juriAlanlari(tur) {
  const enCok = Math.max(0, ...(tur.secenekler ?? []).map((/** @type {any} */ s) => juriUyeSayisi(tur, s.secenekKodu)));
  return Array.from({ length: enCok }, (_, i) => ({
    ad: `ozellikler.juriUyesi${i + 1}`,
    etiket: `${i + 1}. öğretim üyesi (adı soyadı)`,
    tip: /** @type {const} */ ('metin'),
    zorunlu: true,
    ...(i === 0 ? { yardim: `Siz dahil jürideki / komitedeki bütün öğretim üyelerini yazın. ${BELGE_NOTU}` } : {}),
    kosul: (/** @type {any} */ f) => i < juriUyeSayisi(tur, f.secenek),
  }));
}

/**
 * Faaliyet tarihinin sınırları. Tez jürisi ve komitesi (H-2, H-3: `juriUyeSayisi`) ile tez danışmanlığı
 * (I-1, I-2: `ikinciDanismanCarpani` 1'den küçük) doktoralı öğretim üyesinin görevidir; doktoradan önce olamaz.
 * @param {any|undefined} tur kural setindeki faaliyet türü
 * @param {any} aday
 * @returns {import('./tarihSinirlari.js').TarihSiniri}
 */
export function faaliyetTarihSiniri(tur, aday) {
  const p = tur?.yontemParametreleri ?? {};
  const tezGorevi = p.juriUyeSayisi !== undefined || (tur?.puanlamaYontemi === 'SECENEKLI' && (p.ikinciDanismanCarpani ?? 0.5) < 1);
  return tezGorevi ? gecmisSiniri(aday?.doktoraTarihi, 'Doktora tarihi') : gecmisSiniri();
}

/**
 * "Kendi lisansüstü tezimden" onayı. Tür, tezden üretilen faaliyet arayan bir koşulda (Madde 9d, 10d)
 * sayılıyorsa hangi tezden üretildiği de sorulur.
 * @param {any} tur
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {Alan[]}
 */
function tezAlanlari(tur, kuralSetiVeri, kadro, temelAlan) {
  /** @type {Alan} */
  const onay = { ad: 'ozellikler.kendiTezinden', etiket: 'Kendi lisansüstü tezimden', tip: 'onay', zorunlu: false };
  const kosul = (kuralSetiVeri?.kosullar ?? []).find(
    (/** @type {any} */ k) =>
      k.parametreler?.tezden === true && k.kadro === kadro && (k.temelAlan == null || !temelAlan || k.temelAlan === temelAlan) &&
      ((k.parametreler.kodlar ?? []).includes(tur.kod) || (k.parametreler.kategoriler ?? []).includes(tur.kategori)),
  );
  if (!kosul) return [onay];
  return [
    { ...onay, yardim: `Madde ${kosul.maddeNo}: tezinizden üretilmiş en az ${kosul.parametreler.adet} faaliyet aranır, en az biri doktora tezinden olmalıdır.` },
    {
      ad: 'ozellikler.tezTuru',
      etiket: 'Hangi tezden üretildi?',
      tip: 'secim',
      zorunlu: true,
      secenekler: [{ deger: 'yuksekLisans', etiket: 'Yüksek lisans tezi' }, { deger: 'doktora', etiket: 'Doktora tezi' }],
      kosul: (f) => f.ozellikler?.kendiTezinden === true,
    },
  ];
}

/**
 * Eserin, adayın hangi eseri kullanacağını seçtiği (tüketen) adet koşulunda sayılıp sayılamayacağı: 11b, 12b, 13b, 14b.
 * @param {any} tur
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {Alan[]}
 */
function adetSecimAlani(tur, kuralSetiVeri, kadro, temelAlan) {
  if (!kadro) return [];
  const kosul = (kuralSetiVeri?.kosullar ?? []).find(
    (/** @type {any} */ k) =>
      k.tip === 'MIN_ADET' && k.tuketir && k.kadro === kadro && (k.temelAlan == null || !temelAlan || k.temelAlan === temelAlan) &&
      ((k.parametreler?.kodlar ?? []).includes(tur.kod) || (k.parametreler?.kategoriler ?? []).includes(tur.kategori)),
  );
  if (!kosul) return [];
  const { adet, kendiTezindenHaric, ozellikSuzgeci } = kosul.parametreler;
  const secenekler = ozellikSuzgeci?.[tur.kod]?.secenek;
  return [{
    ad: 'ozellikler.adetteKullan',
    etiket: `Madde ${kosul.maddeNo} adet koşulunda bu eseri kullan`,
    tip: 'onay',
    zorunlu: false,
    yardim: `Madde ${kosul.maddeNo} için en az ${adet} eser gerekir; burada kullanılan eser sonraki koşullarda sayılmaz. `
      + 'Hiçbir eseri seçmezseniz en yüksek puanlısı kullanılır.',
    // Başlıca eser olarak kullanılan, kendi tezinden ya da sayılmayan dizindeki eserde seçenek açılmaz.
    kosul: (f) =>
      !f.baslicaEser && !(kendiTezindenHaric && f.ozellikler?.kendiTezinden) && (!secenekler || secenekler.includes(f.secenek)),
  }];
}

/**
 * Faaliyet türünü kapsayan belirli tipteki tavan kayıtları (ör. MUKERRER_ESER).
 * @param {any} tur
 * @param {any} kuralSetiVeri
 * @param {string} tip
 * @returns {any[]}
 */
function kapsayanTavanlar(tur, kuralSetiVeri, tip) {
  const kategori = String(tur.kod).split('-')[0];
  return (kuralSetiVeri?.tavanlar ?? []).filter(
    (/** @type {any} */ t) =>
      t.tip === tip && ((t.kapsam?.kodlar ?? []).includes(tur.kod) || (t.kapsam?.kategoriler ?? []).includes(kategori)),
  );
}

/**
 * Koşulların ve başlıca eser kurallarının bu kod için beyan süzgeçleri (`ozellikSuzgeci`): alan adı →
 * koşullarda ve başlıca eserde izin verilen değerler. Kadro / alan verilirse yalnız onlara ait kayıtlar taranır.
 * @param {string} kod
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {Map<string, { kosul: Set<any>, baslica: Set<any> }>}
 */
function suzgecIzinleri(kod, kuralSetiVeri, kadro, temelAlan) {
  /** @type {Map<string, { kosul: Set<any>, baslica: Set<any> }>} */
  const harita = new Map();
  /** @param {any} suzgec @param {'kosul'|'baslica'} yer */
  const ekle = (suzgec, yer) => {
    for (const [alan, degerler] of Object.entries(suzgec?.[kod] ?? {})) {
      if (!harita.has(alan)) harita.set(alan, { kosul: new Set(), baslica: new Set() });
      for (const d of /** @type {any[]} */ (degerler)) harita.get(alan)?.[yer].add(d);
    }
  };
  for (const k of kuralSetiVeri?.kosullar ?? []) {
    if (kadro && k.kadro !== kadro) continue;
    if (temelAlan && k.temelAlan != null && k.temelAlan !== temelAlan) continue;
    ekle(k.parametreler?.ozellikSuzgeci, 'kosul');
    ekle(k.parametreler?.ikame?.ozellikSuzgeci, 'kosul');
  }
  for (const r of uygunBaslicaEserKurallari(kuralSetiVeri, kadro, temelAlan)) ekle(r.sartlar?.ozellikSuzgeci, 'baslica');
  return harita;
}

/**
 * Süzgeçli alanın yardım metni: hangi beyanın nerede sayıldığı. Süzgeç yoksa `undefined`.
 * @param {{ kosul: Set<any>, baslica: Set<any> }|undefined} izin
 * @param {(deger: any) => string} etiketle
 * @returns {string|undefined}
 */
function suzgecYardimi(izin, etiketle) {
  if (!izin) return undefined;
  const liste = (/** @type {Set<any>} */ k) => [...k].map((d) => `“${etiketle(d)}”`).join(', ');
  const parcalar = [];
  if (izin.kosul.size > 0) parcalar.push(`Bazı koşullarda yalnızca ${liste(izin.kosul)} beyanı sayılır; diğerleri genel puanda sayılır.`);
  if (izin.baslica.size > 0) parcalar.push(`Başlıca eser olarak yalnızca ${liste(izin.baslica)} beyanı sayılır.`);
  return [...parcalar, BELGE_NOTU].join(' ');
}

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
 * @param {string} [temelAlan] seçili temel alan; verilirse başlıca eser kuralları alana göre de süzülür
 * @returns {Alan[]}
 */
export function formAlanlari(tur, kuralSetiVeri, kadro, temelAlan) {
  const p = tur.yontemParametreleri ?? {};
  const mukerrerEser = kapsayanTavanlar(tur, kuralSetiVeri, 'MUKERRER_ESER').length > 0;
  const mukerrerAtif = kapsayanTavanlar(tur, kuralSetiVeri, 'MUKERRER_ATIF').length > 0;
  const izinler = suzgecIzinleri(tur.kod, kuralSetiVeri, kadro, temelAlan);
  /** @type {Alan} */
  const baslik = { ad: 'baslik', etiket: 'Başlık', tip: 'metin', zorunlu: true };
  if (mukerrerAtif) baslik.yardim = 'Atıf alan eseriniz (toplu kayıtta kısa bir açıklama)';
  /** @type {Alan[]} */
  const alanlar = [baslik];
  if (mukerrerEser) {
    // Ek-2 md. 1: aynı yayın farklı faaliyetler kapsamında yalnızca bir kez puanlanır.
    alanlar.push({
      ad: 'eserKimligi',
      etiket: 'Eser kimliği (DOI / ISBN, isteğe bağlı)',
      tip: 'metin',
      zorunlu: false,
      yardim: 'Aynı eser iki kez puanlanmaz: başlığı ya da kimliği aynı kayıtlardan yalnızca en yüksek puanlısı sayılır. '
        + `Yeni baskı ya da aynı adlı farklı eserler için kimliği girin. ${BELGE_NOTU}`,
    });
  }

  if ((tur.secenekler ?? []).length > 1) {
    /** @type {Alan} */
    const secenek = {
      ad: 'secenek',
      // C kategorisinde seçenekler dizinlerdir (BKCI, Scopus / ECM, PQEC, Jstor, DOAB / diğer).
      etiket: tur.kategori === 'C' ? 'Dizin' : 'Seçenek',
      tip: 'secim',
      zorunlu: true,
      secenekler: tur.secenekler.map((/** @type {any} */ s) => ({ deger: s.secenekKodu, etiket: s.etiket })),
    };
    const yardim = suzgecYardimi(izinler.get('secenek'), (d) =>
      tur.secenekler.find((/** @type {any} */ s) => s.secenekKodu === d)?.etiket ?? d);
    if (yardim) secenek.yardim = yardim;
    alanlar.push(secenek);
  }
  const juri = juriAlanlari(tur);
  alanlar.push(...juri);

  const ilkYazarSarti = uygunBaslicaEserKurallari(kuralSetiVeri, kadro, temelAlan).some(
    (/** @type {any} */ r) => r.faaliyetKodlari.includes(tur.kod) && (r.sartlar?.herhangiBiri ?? []).includes('ilkYazar'),
  );
  const yazarAlanlari = () => {
    /** @type {Alan} */
    const sira = { ad: 'yazarSirasi', etiket: 'Yazar sıranız', tip: 'sayi', zorunlu: true, min: 1 };
    // Madde 6, Mimarlık / Sosyal / Sağlık 1.3: "Makalenin yazarlarından ilk sırada yer alan yazar".
    if (ilkYazarSarti) sira.yardim = 'İlk sıradaki yazarsanız (1) bu makale başlıca eser şartını karşılar (Madde 6, 1.3).';
    alanlar.push({ ad: 'yazarSayisi', etiket: 'Yazar sayısı', tip: 'sayi', zorunlu: true, min: 1 }, sira);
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
      if (mukerrerAtif) {
        // Tablo 2, G: "Adayın bir eserine aynı yayında birden fazla yapılan atıf tek atıf olarak sayılır."
        alan.etiket = 'Atıf yapan yayın sayısı';
        alan.yardim = `Aynı yayındaki birden çok atıf bir sayılır; atıf yapan farklı yayın sayısını girin. ${BELGE_NOTU}`;
      }
      alanlar.push(alan);
      if (mukerrerAtif) {
        alanlar.push({
          ad: 'ozellikler.atifYapanYayin',
          etiket: 'Atıf yapan yayın (isteğe bağlı)',
          tip: 'metin',
          zorunlu: false,
          yardim: 'Tek bir atıf yapan yayını giriyorsanız adını ya da DOI’sini yazın: kayıt 1 atıf sayılır ve aynı yayından '
            + 'aynı eserinize gelen atıf birden çok kayıtta geçerse bir kez sayılır.',
        });
      }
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
        yardim: `En az ${p.bursiyerMinAy ?? 6} ay olmalıdır (daha kısa sürede puan verilmez)`,
        kosul: (f) => f.ozellikler?.rol === 'bursiyer',
      });
      break;
    case 'DURUM_CARPANLI': {
      /** @type {Alan} */
      const durum = {
        ad: 'ozellikler.durum',
        etiket: 'Durum',
        tip: 'secim',
        zorunlu: true,
        secenekler: Object.keys(p.carpanlar ?? {}).map((anahtar) => ({
          deger: anahtar,
          etiket: etiket('durum', anahtar),
        })),
      };
      const yardim = suzgecYardimi(izinler.get('durum'), (d) => etiket('durum', d));
      if (yardim) durum.yardim = yardim;
      alanlar.push(durum);
      break;
    }
    case 'EKIP':
      alanlar.push({ ad: 'ozellikler.ekip', etiket: 'Ekip çalışması', tip: 'onay', zorunlu: false });
      break;
    case 'SECENEKLI':
      if ((p.ikinciDanismanCarpani ?? 0.5) < 1) {
        alanlar.push({ ad: 'ozellikler.ikinciDanisman', etiket: 'İkinci danışmanım', tip: 'onay', zorunlu: false });
      }
      break;
    default:
      break;
  }

  for (const grupAlani of grupAlanlari(tur, kuralSetiVeri)) {
    alanlar.push({ ad: `ozellikler.${grupAlani}`, etiket: 'Toplantı / etkinlik adı', tip: 'metin', zorunlu: false });
  }
  alanlar.push({
    ad: 'tarih',
    etiket: 'Tarih',
    tip: 'tarih',
    zorunlu: juri.length > 0,
    sinir: (aday) => faaliyetTarihSiniri(tur, aday),
    yardim: juri.length > 0 ? 'Savunmanın ya da komite toplantısının tarihi' : 'Tarih girilmezse tarih sınırlı koşullarda sayılmaz',
  });
  // Jüri / komite üyeliği (H-2, H-3) kendi tezinden üretilmiş olamaz.
  if (juri.length === 0) alanlar.push(...tezAlanlari(tur, kuralSetiVeri, kadro, temelAlan));

  alanlar.push(...baslicaEserAlanlari(tur.kod, kuralSetiVeri, kadro, temelAlan));
  alanlar.push(...adetSecimAlani(tur, kuralSetiVeri, kadro, temelAlan));
  return alanlar;
}

/**
 * Türün girdiği GRUP_ADET tavanlarının gruplama alanları (varsayılan 'toplanti').
 * @param {any} tur
 * @param {any} kuralSetiVeri
 * @returns {string[]}
 */
function grupAlanlari(tur, kuralSetiVeri) {
  const kategori = String(tur.kod).split('-')[0];
  const alanlar = (kuralSetiVeri?.tavanlar ?? [])
    .filter(
      (/** @type {any} */ t) =>
        t.tip === 'GRUP_ADET' &&
        ((t.kapsam?.kodlar ?? []).includes(tur.kod) || (t.kapsam?.kategoriler ?? []).includes(kategori)),
    )
    .map((/** @type {any} */ t) => t.parametreler?.grupAlani ?? 'toplanti');
  return [...new Set(alanlar)];
}

/**
 * Kadro grubuna ve temel alana uyan başlıca eser kuralları. Kadro ya da alan verilmezse o ölçüt uygulanmaz.
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {any[]}
 */
function uygunBaslicaEserKurallari(kuralSetiVeri, kadro, temelAlan) {
  const grup = /** @type {Object<string, string>} */ (KADRO_GRUBU)[kadro ?? ''];
  return (kuralSetiVeri?.baslicaEserKurallari ?? []).filter(
    (/** @type {any} */ r) => (!grup || r.kadroGrubu === grup) && (!temelAlan || r.temelAlan === temelAlan),
  );
}

/**
 * Seçili kadro ve temel alanda başlıca eser olabilen faaliyet kodları (formdaki kutuyla aynı kural).
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {Set<string>}
 */
export function baslicaEserKodlari(kuralSetiVeri, kadro, temelAlan) {
  return new Set(
    uygunBaslicaEserKurallari(kuralSetiVeri, kadro, temelAlan).flatMap((/** @type {any} */ r) => r.faaliyetKodlari),
  );
}

/**
 * Başlıca eser kutusu ve şart onayları; yalnızca kod `baslicaEserKurallari`'nda geçiyorsa.
 * @param {string} kod
 * @param {any} kuralSetiVeri
 * @param {string} [kadro]
 * @param {string} [temelAlan]
 * @returns {Alan[]}
 */
function baslicaEserAlanlari(kod, kuralSetiVeri, kadro, temelAlan) {
  const grup = /** @type {Object<string, string>} */ (KADRO_GRUBU)[kadro ?? ''];
  const kurallar = uygunBaslicaEserKurallari(kuralSetiVeri, kadro, temelAlan).filter(
    (/** @type {any} */ r) => r.faaliyetKodlari.includes(kod),
  );
  if (kurallar.length === 0) return [];

  /** @type {Alan[]} */
  const alanlar = [{
    ad: 'baslicaEser',
    etiket: 'Başlıca eser olarak kullan',
    tip: 'onay',
    zorunlu: false,
    yardim: `Başlıca eser ve şart beyanları (danışman, proje, ilk yazar, tek isimli patent) ${BELGE_NOTU.charAt(0).toLocaleLowerCase('tr')}${BELGE_NOTU.slice(1)}`,
  }];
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
  for (const ad of /** @type {const} */ (['tekIsimli'])) {
    if (!sartlar.has(ad)) continue;
    alanlar.push({ ad: `ozellikler.${ad}`, ...SABIT_SART_ALANLARI[ad], tip: 'onay', zorunlu: false, kosul: (f) => Boolean(f.baslicaEser) });
  }
  return alanlar;
}

/**
 * Faaliyet kaydını alanlara göre doğrular. Hata yoksa `{}` döner.
 * @param {any} faaliyet
 * @param {Alan[]} alanlar
 * @param {any} [aday] tarih sınırları için (ör. tez jürisi doktoradan önce olamaz)
 * @returns {Object<string, string>}
 */
export function faaliyetDogrula(faaliyet, alanlar, aday) {
  /** @type {Object<string, string>} */
  const hatalar = {};
  for (const alan of alanlar) {
    if (alan.kosul && !alan.kosul(faaliyet)) continue;
    if (alan.zorunlu && bos(alanOku(faaliyet, alan.ad))) hatalar[alan.ad] = 'Bu alan zorunludur';
  }
  for (const { ad, sinir } of alanlar) {
    const hata = sinir && !hatalar[ad] ? tarihHatasi(alanOku(faaliyet, ad), sinir(aday)) : null;
    if (hata) hatalar[ad] = hata;
  }
  /** @type {(ad: string) => Alan|undefined} */
  const gorunen = (ad) => alanlar.find((a) => a.ad === ad && (!a.kosul || a.kosul(faaliyet)));
  for (const ad of ['yazarSayisi', 'yazarSirasi']) {
    const deger = faaliyet[ad];
    if (hatalar[ad] || bos(deger) || !gorunen(ad)) continue;
    if (!Number.isInteger(deger)) hatalar[ad] = 'Tam sayı olmalıdır';
    else if (deger < 1) hatalar[ad] = 'En az 1 olmalıdır';
  }
  const sayi = faaliyet.yazarSayisi;
  const sira = faaliyet.yazarSirasi;
  if (!hatalar.yazarSirasi && !hatalar.yazarSayisi && gorunen('yazarSirasi') && !bos(sayi) && !bos(sira) && sira > sayi) {
    hatalar.yazarSirasi = 'Sıranız yazar sayısından büyük olamaz';
  }
  if (!hatalar.miktar && gorunen('miktar') && !bos(faaliyet.miktar) && faaliyet.miktar < 0) {
    hatalar.miktar = 'Negatif olamaz';
  }
  return hatalar;
}
