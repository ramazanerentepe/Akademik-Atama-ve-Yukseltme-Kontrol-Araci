// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/** Kural setindeki `tarihSiniri` değeri → aday alanı ve ipucunda geçen ad. */
const SINIR_ALANLARI = {
  doktora: { alan: 'doktoraTarihi', ad: 'Doktora mezuniyet tarihi (başvurduğunuz alanla ilgili)' },
  docentlik: { alan: 'docentlikTarihi', ad: 'Doçentlik unvanını aldığınız tarih' },
  sonAtama: { alan: 'sonAtamaTarihi', ad: 'En son atama veya görev uzatma tarihi' },
};

/**
 * Sağlanmayan bir koşulun tarih sınırı, adayın girmediği bir tarihe bağlıysa kullanıcıya
 * gösterilecek ipucunu döner; yoksa null. Ham kural `maddeNo`, kadro ve temel alanla bulunur.
 * @param {{ maddeNo: string, saglandi: boolean }} sonuc
 * @param {{ kosullar?: any[] } | null | undefined} kuralSetiVeri
 * @param {{ kadro?: string|null, temelAlan?: string|null } & Object<string, any> | null | undefined} aday
 * @returns {string|null}
 */
export function eksikTarihIpucu(sonuc, kuralSetiVeri, aday) {
  if (sonuc.saglandi || !aday || !kuralSetiVeri) return null;
  const kural = (kuralSetiVeri.kosullar ?? []).find(
    (k) =>
      k.maddeNo === sonuc.maddeNo &&
      k.kadro === aday.kadro &&
      (k.temelAlan === null || k.temelAlan === undefined || k.temelAlan === aday.temelAlan),
  );
  const p = kural?.parametreler ?? {};
  const sinirlar = [p.tarihSiniri, p.altEsik?.tarihSiniri, p.ikame?.tarihSiniri].filter(Boolean);
  for (const sinir of sinirlar) {
    const tanim = /** @type {Object<string, {alan: string, ad: string}>} */ (SINIR_ALANLARI)[sinir];
    if (tanim && !aday[tanim.alan]) return `${tanim.ad} girilmediği için bu koşulda faaliyet sayılmıyor`;
  }
  return null;
}
