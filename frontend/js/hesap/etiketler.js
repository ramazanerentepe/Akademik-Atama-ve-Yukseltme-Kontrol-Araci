// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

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
 * `secenek`, biri yeterli olan beyan grubunda seçeneğin adıdır (yoksa `etiket`).
 * @type {Object<string, { etiket: string, yardim?: string, birim?: string, secenek?: string }>}
 */
const BEYANLAR = {
  SANAYI_ISBIRLIGI: { etiket: 'Sanayi işbirliği yayını', yardim: 'Sanayi, kamu kurumu ya da meslek odasıyla ortak yayın' },
  POSTDOK_AY: { etiket: 'Post-doktora süresi', secenek: 'Post-doktora', birim: 'ay', yardim: 'Araştırma / teknik üniversitelerdeki süre' },
  ARGE_PROJESI: { etiket: 'Ar-Ge projesi', yardim: 'TÜBİTAK / TÜSEB / AB / TUB ya da BAP projesi' },
  ATAMA_YIL: { etiket: 'Son atamadan bu yana süre', birim: 'yıl' },
  TEZDEN_IKI_FAALIYET: { etiket: 'Tezden üretilen faaliyetler', yardim: 'En az ikisi tezlerden, biri doktora tezinden' },
  DIL_PUANI: { etiket: 'Yabancı dil puanı', birim: 'puan', yardim: 'Başvuru tarihinde geçerli sınav puanı' },
  YABANCI_DIL_BOLUM: { etiket: 'Tamamen yabancı dilde eğitim veren bölüm', yardim: 'Tamamen yabancı dilde eğitim veren bir bölümde görev yapıyorsanız işaretleyin; bu durumda en az 85 puan gerekir.' },
  DERS_VEYA_TEZ: { etiket: 'Ders verme ya da tez yönetimi', yardim: 'Başvurulan alanda ders ya da asıl danışmanlık' },
  LISANSUSTU_TEZ_YONETIMI: { etiket: 'Lisansüstü tez yönetimi', yardim: 'En az iki tez, biri tamamlanmış' },
  TIK_UYELIGI_PROGRAMSIZ: { etiket: 'TİK üyeliği (programsız bölüm)', yardim: 'En az iki farklı tez çalışmasında; üyeliklerinizi Faaliyetler adımında H-3 olarak ekleyin' },
  TEZ_SAVUNMASI_PROGRAMSIZ: { etiket: 'Tez savunmasına katılım (programsız bölüm)', yardim: 'En az iki farklı tez savunması; jüri üyeliklerinizi Faaliyetler adımında H-2 olarak ekleyin' },
  DOCENTLIK_SONRASI_CALISMA_YIL: { etiket: 'Doçentlik sonrası çalışma süresi', birim: 'yıl', yardim: 'Açık profesörlük kadrosunun alanında' },
  LISANSUSTU_PROGRAMI_VAR: { etiket: 'Bölümde lisansüstü program var', yardim: 'Yoksa TİK üyeliği ya da tez savunması aranır' },
};

/**
 * Beyan kodunun kısa etiketi, birimi ve yardım metni; sözlükte yoksa `undefined`.
 * @param {string} kod
 * @returns {{ etiket: string, yardim?: string, birim?: string, secenek?: string } | undefined}
 */
export function beyanBilgisi(kod) {
  return Object.hasOwn(BEYANLAR, kod) ? BEYANLAR[kod] : undefined;
}
