// @ts-check

/**
 * Seçilen kadro ve alan için kullanıcıdan alınacak beyan alanlarını kural setinden çıkarır.
 * BEYAN koşulları (BIRINDEN_BIRI altındakiler dahil) ve `esikCarpaniBeyan` anahtarları taranır.
 * `temelAlan` boş olan koşul her alan için geçerlidir. Kodlar ilk görülen etiketle benzersizleştirilir.
 *
 * Tür `beklenen`'den çıkar: `min` varsa sayı, `esit` varsa onay; `alternatif.beyanKodu` ayrıca onay alanıdır.
 * @param {{ kosullar: any[] }} kuralSetiVeri
 * @param {string} kadro
 * @param {string} temelAlan
 * @returns {{ kod: string, etiket: string, tip: 'sayi'|'onay' }[]}
 */
export function beyanAlanlari(kuralSetiVeri, kadro, temelAlan) {
  /** @type {Map<string, { kod: string, etiket: string, tip: 'sayi'|'onay' }>} */
  const alanlar = new Map();
  /** @param {string} kod @param {string} etiket @param {'sayi'|'onay'} tip */
  const ekle = (kod, etiket, tip) => {
    if (!alanlar.has(kod)) alanlar.set(kod, { kod, etiket, tip });
  };

  for (const k of kuralSetiVeri.kosullar) {
    if (k.kadro !== kadro) continue;
    if (k.temelAlan !== null && k.temelAlan !== undefined && k.temelAlan !== temelAlan) continue;
    const p = k.parametreler ?? {};
    if (k.tip === 'BEYAN' && p.beyanKodu) {
      const beklenen = p.beklenen ?? {};
      const tip = beklenen.min !== undefined ? 'sayi' : 'onay';
      ekle(p.beyanKodu, k.aciklama, tip);
      if (beklenen.alternatif?.beyanKodu) {
        ekle(
          beklenen.alternatif.beyanKodu,
          `Tamamen yabancı dille eğitim yapılan bölümdeyim (en az ${beklenen.alternatif.min} puan aranır)`,
          'onay',
        );
      }
    }
    if (p.esikCarpaniBeyan) {
      ekle(p.esikCarpaniBeyan, 'Son atamadan bu yana yıl', 'sayi');
    }
  }
  return [...alanlar.values()];
}
