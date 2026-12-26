// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { tarihYaz } from '../yardimcilar.js';

/** Sabit anahtar → Türkçe etiket sözlükleri. */
const SOZLUKLER = {
  rol: {
    koordinatorDanisman: 'Koordinatör / danışman',
    yurutucu: 'Yürütücü',
    arastirmaci: 'Araştırmacı',
    danisman: 'Danışman',
    bursiyer: 'Bursiyer',
  },
  durum: {
    basvuru: 'Başvuru',
    onay: 'Onay',
    tescil: 'Tescil',
    ticari: 'Ticarileşme',
  },
  birim: {
    adet: 'adet',
    ay: 'ay',
    yil: 'yıl',
    yariyil: 'yarıyıl',
  },
  kadro: {
    DR_OGR_UYESI: 'Dr. Öğretim Üyesi',
    DR_OGR_YENIDEN: 'Dr. Öğretim Üyesi (yeniden atama)',
    DOCENT: 'Doçent',
    PROFESOR: 'Profesör',
  },
  temelAlan: {
    MUH: 'Mühendislik',
    MIM_SOS_SAG: 'Mimarlık, Sosyal, Beşeri, İdari ve Sağlık Bilimleri',
  },
};

/**
 * Anahtarı Türkçe etikete çevirir. Sözlükte olmayan anahtar olduğu gibi döner.
 * @param {'rol'|'durum'|'birim'|'kadro'|'temelAlan'} sozluk
 * @param {string} anahtar
 * @returns {string}
 */
export function etiket(sozluk, anahtar) {
  const tablo = /** @type {Object<string, string>} */ (SOZLUKLER[sozluk] ?? {});
  return Object.hasOwn(tablo, anahtar) ? tablo[anahtar] : anahtar;
}

/**
 * Beyan kodu → kısa etiket, birim ve yardım metni. Uzun koşul açıklaması kural setinden gelir
 * ve "i" simgesinin ipucunda gösterilir; sözlükte olmayan kod için o açıklama etiket olur.
 * `secenekler`, `tip` ve `uygunDegil` beyan ayrıntılarına (kural setindeki `detaylar`) aittir: seçim listesi, girdi
 * türü ve izin verilmeyen değerin açıklaması.
 * `secenek`, biri yeterli olan beyan grubunda seçeneğin adıdır (yoksa `etiket`).
 * @typedef {{ etiket: string, yardim?: string, birim?: string, secenek?: string, tip?: 'tarih'|'uzunMetin',
 *   secenekler?: Object<string, string>, uygunDegil?: string }} BeyanBilgisi
 * @type {Object<string, BeyanBilgisi>}
 */
const BEYANLAR = {
  SANAYI_ISBIRLIGI: { etiket: 'Sanayi işbirliği yayını', yardim: 'Sanayi, kamu kurumu ya da meslek odasıyla ortak yayın' },
  POSTDOK_AY: { etiket: 'Post-doktora süresi', secenek: 'Post-doktora', birim: 'ay', yardim: 'Araştırma / teknik üniversitelerdeki süre' },
  ARGE_PROJESI: { etiket: 'Ar-Ge projesi', yardim: 'TÜBİTAK / TÜSEB / AB / TUB ya da BAP projesi' },
  SANAYI_KURULUS: { etiket: 'Kuruluş adı', yardim: 'İşbirliği yapılan sanayi kuruluşu, kamu kurumu ya da meslek odası' },
  SANAYI_YAYIN_ADI: { etiket: 'Yayın adı' },
  SANAYI_YAYIN_TARIHI: { etiket: 'Yayın tarihi', tip: 'tarih' },
  POSTDOK_UNIVERSITE_TURU: {
    etiket: 'Üniversite türü',
    secenekler: { arastirma: 'Araştırma üniversitesi', teknik: 'Teknik üniversite', yurtDisi: 'Yurt dışında üniversite' },
  },
  POSTDOK_UNIVERSITE: { etiket: 'Üniversite adı' },
  ARGE_KAYNAK: {
    etiket: 'Proje kaynağı',
    secenekler: { TUBITAK: 'TÜBİTAK', TUSEB: 'TÜSEB', AB: 'AB', TUB: 'TUB', BAP_ONCELIKLI: 'BAP Öncelikli Alan projesi' },
  },
  ARGE_PROJE_ADI: { etiket: 'Proje adı' },
  ARGE_ROL: {
    etiket: 'Projedeki rolünüz',
    yardim: 'Yalnızca yürütücü ve araştırmacı rolü sayılır',
    secenekler: { yurutucu: 'Yürütücü', arastirmaci: 'Araştırmacı', danisman: 'Danışman', bursiyer: 'Bursiyer' },
    uygunDegil: 'Madde 7.3 için rolünüz yürütücü ya da araştırmacı olmalı',
  },
  ARGE_EKIP: { etiket: 'Projede çalışanlar', yardim: 'Ad soyad ve görevleri, ör. “Ayşe Yılmaz (yürütücü), Ali Kaya (araştırmacı)”', tip: 'uzunMetin' },
  ARGE_BASLANGIC: { etiket: 'Proje başlangıç tarihi', tip: 'tarih' },
  ARGE_DURUM: { etiket: 'Proje durumu', secenekler: { devam: 'Devam ediyor', tamamlandi: 'Tamamlandı' } },
  ARGE_BITIS: { etiket: 'Proje bitiş tarihi', tip: 'tarih' },
  ATAMA_YIL: { etiket: 'Son atamadan bu yana süre', birim: 'yıl' },
  DIL_PUANI: { etiket: 'Yabancı dil sınavı', birim: 'puan', yardim: 'Başvuru tarihinde geçerli sınav puanı' },
  YABANCI_DIL_BOLUM: { etiket: 'Tamamen yabancı dilde eğitim veren bölüm', yardim: 'Bu durumda daha yüksek puan aranır' },
  DERS_VEYA_TEZ: { etiket: 'Ders verme ya da tez yönetimi', yardim: 'Başvurulan alanda ders ya da asıl danışmanlık' },
  LISANSUSTU_TEZ_YONETIMI: { etiket: 'Lisansüstü tez yönetimi', yardim: 'En az iki tez, biri tamamlanmış' },
  TIK_UYELIGI_PROGRAMSIZ: { etiket: 'TİK üyeliği (programsız bölüm)', yardim: 'En az iki farklı tez çalışmasında; üyeliklerinizi Faaliyetler adımında H-3 olarak ekleyin' },
  TEZ_SAVUNMASI_PROGRAMSIZ: { etiket: 'Tez savunmasına katılım (programsız bölüm)', yardim: 'En az iki farklı tez savunması; jüri üyeliklerinizi Faaliyetler adımında H-2 olarak ekleyin' },
  DOCENTLIK_SONRASI_CALISMA_YIL: { etiket: 'Doçentlik sonrası çalışma süresi', birim: 'yıl', yardim: 'Açık profesörlük kadrosunun alanında' },
  LISANSUSTU_PROGRAMI_VAR: { etiket: 'Bölümde lisansüstü program var', yardim: 'Yoksa TİK üyeliği ya da tez savunması aranır' },
};

/** Zorunlu açıklamalarda ne yazılacağı (beyan kodu → yardım metni). @type {Object<string, string>} */
const ACIKLAMA_YARDIMLARI = {
  SANAYI_ISBIRLIGI: 'Kuruluşta çalışan yazarı ve işbirliğini yazın',
  DERS_VEYA_TEZ: 'Verdiğiniz dersleri ya da yönettiğiniz tezleri yazın',
  LISANSUSTU_TEZ_YONETIMI: 'Yönettiğiniz tezleri ve tamamlananı yazın',
  TIK_UYELIGI_PROGRAMSIZ: 'Üye olduğunuz komitelerin tezlerini yazın',
  TEZ_SAVUNMASI_PROGRAMSIZ: 'Katıldığınız tez savunmalarını yazın',
  LISANSUSTU_PROGRAMI_VAR: 'Bölümdeki lisansüstü programı yazın',
  DOCENTLIK_SONRASI_CALISMA_YIL: 'Doçentlikten sonra çalıştığınız kurumları ve süreleri yazın',
  ATAMA_YIL: 'Atama dönemlerinizi ve sürelerini yazın',
};

const ACIKLAMA_EKI = '_ACIKLAMA';

/**
 * Beyan kodunun kısa etiketi, birimi ve yardım metni; sözlükte yoksa `undefined`.
 * @param {string} kod
 * @returns {BeyanBilgisi | undefined}
 */
export function beyanBilgisi(kod) {
  if (kod.endsWith(ACIKLAMA_EKI)) {
    return { etiket: 'Açıklama', tip: 'uzunMetin', yardim: ACIKLAMA_YARDIMLARI[kod.slice(0, -ACIKLAMA_EKI.length)] };
  }
  return Object.hasOwn(BEYANLAR, kod) ? BEYANLAR[kod] : undefined;
}

/**
 * Adayın beyana yazdığı açıklamanın saklandığı anahtar.
 * @param {string} kod
 */
export const aciklamaKodu = (kod) => `${kod}${ACIKLAMA_EKI}`;

/**
 * Beyan ayrıntısının okunur değeri: seçimde etiket, tarihte GG.AA.YYYY. Boş ya da metin olmayan değerde ''.
 * @param {string} kod
 * @param {unknown} deger
 * @returns {string}
 */
export function beyanDegerMetni(kod, deger) {
  if (typeof deger !== 'string') return '';
  const bilgi = beyanBilgisi(kod);
  if (bilgi?.secenekler) return Object.hasOwn(bilgi.secenekler, deger) ? bilgi.secenekler[deger] : deger;
  return bilgi?.tip === 'tarih' ? tarihYaz(deger) : deger.trim();
}
