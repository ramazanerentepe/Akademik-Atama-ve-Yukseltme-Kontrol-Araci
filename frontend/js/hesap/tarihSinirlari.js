// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { bugunMetni, tarihYaz } from '../yardimcilar.js';

/** Hiçbir tarih alanında bundan öncesi kabul edilmez. */
export const EN_ESKI_TARIH = '1970-01-01';

/** Sonuç belgesinde yazabilecek geçerlilik tarihinin bugünden en çok kaç yıl sonra olabileceği. */
const BELGE_GECERLILIK_YILI = 10;

/**
 * Tarih alanının sınırları (iki uç dahil). `minAdi`, alt sınır başka bir tarihten geliyorsa onun adıdır.
 * @typedef {{ min: string, max: string, minAdi?: string }} TarihSiniri
 */

const gecerliMi = (/** @type {unknown} */ d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/**
 * Olmuş bir olayın sınırları: en eski tarihten (ya da verilen önceki olaydan) bugüne kadar.
 * @param {string|null|undefined} [onceki] bu olaydan önce olması gereken tarih (ör. doçentlik için doktora)
 * @param {string} [oncekiAdi]
 * @returns {TarihSiniri}
 */
export function gecmisSiniri(onceki, oncekiAdi) {
  const max = bugunMetni();
  if (gecerliMi(onceki) && /** @type {string} */ (onceki) > EN_ESKI_TARIH && /** @type {string} */ (onceki) <= max) {
    return { min: /** @type {string} */ (onceki), max, minAdi: oncekiAdi };
  }
  return { min: EN_ESKI_TARIH, max };
}

/**
 * Sonuç belgesinde yazan geçerlilik tarihinin sınırları: sınav tarihinden başlar, gelecekte olabilir.
 * @param {string|null|undefined} sinavTarihi
 * @returns {TarihSiniri}
 */
export function belgeGecerlilikSiniri(sinavTarihi) {
  const bugun = bugunMetni();
  return { ...gecmisSiniri(sinavTarihi, 'Sınav tarihi'), max: `${Number(bugun.slice(0, 4)) + BELGE_GECERLILIK_YILI}${bugun.slice(4)}` };
}

/** Kadro tarihleri: doçentlik ve son atama doktoradan önce olamaz. @type {Object<string, (aday: any) => TarihSiniri>} */
const ADAY_SINIRLARI = {
  doktoraTarihi: () => gecmisSiniri(),
  docentlikTarihi: (aday) => gecmisSiniri(aday.doktoraTarihi, 'Doktora tarihi'),
  sonAtamaTarihi: (aday) => gecmisSiniri(aday.doktoraTarihi, 'Doktora tarihi'),
};

/**
 * @param {'doktoraTarihi'|'docentlikTarihi'|'sonAtamaTarihi'} alan
 * @param {any} aday
 * @returns {TarihSiniri}
 */
export const adayTarihSiniri = (alan, aday) => ADAY_SINIRLARI[alan](aday);

/**
 * Elle yazılırken yılı henüz tamamlanmamış değer (tarayıcı 2015 yazılırken 0002, 0020, 0201 bildirir).
 * @param {string} deger
 */
export const yariYilMi = (deger) => deger.startsWith('0');

/**
 * Sınır dışındaki tarihin açıklaması; tarih boşsa ya da sınırlar içindeyse null.
 * @param {string|null|undefined} deger
 * @param {TarihSiniri} sinir
 * @returns {string|null}
 */
export function tarihHatasi(deger, { min, max, minAdi }) {
  if (deger === undefined || deger === null || deger === '') return null;
  if (!gecerliMi(deger)) return 'Geçerli bir tarih girin';
  if (deger > max) return max === bugunMetni() ? 'Gelecek bir tarih seçilemez' : `En geç ${tarihYaz(max)} seçilebilir`;
  if (deger < min) return minAdi ? `${minAdi} (${tarihYaz(min)}) öncesi seçilemez` : `${tarihYaz(min)} öncesi seçilemez`;
  return null;
}
