// @ts-check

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
