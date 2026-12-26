// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiMetni, tarihYaz } from '../yardimcilar.js';

/** @typedef {ReturnType<typeof import('../hesaplama/dilSinavi.js').dilSinaviDegerlendir>} DilDegerlendirmesi */

/**
 * Yabancı dil sınavı değerlendirmesinin iki parçası: `ana` sonucun kaç puan sayıldığını (ya da eksiği),
 * `ek` geçerliliğini ya da neden sayılmadığını söyler.
 * @param {DilDegerlendirmesi} d
 * @returns {{ ana: string, ek: string|null }}
 */
export function dilSinaviMetinleri(d) {
  switch (d.durum) {
    case 'SINAV_YOK':
      return { ana: 'Yabancı dil sınavı seçilmedi', ek: null };
    case 'SONUC_YOK':
      return { ana: `${d.sinav} sonucu girilmedi`, ek: null };
    case 'SONUC_GECERSIZ':
      return { ana: `Girilen puan ${d.sinav} puan aralığında değil`, ek: null };
    case 'KARSILIK_YOK':
      return { ana: `${d.sinav} puanınızın (${d.sonuc}) KPDS/ÜDS/YDS/e-YDS karşılığı yok`, ek: 'puan sayılmıyor' };
    default:
  }
  const puan = sayiMetni(d.karsilik);
  // Düzey adındaki parantez ("C1 · Gut (80-89)") iç içe düşmesin.
  const beyan = (d.sonuc ?? '').replace(/ \((.*)\)$/, ', $1');
  const sonuc = d.dogrudan ? `${d.sinav} puanınız` : `${d.sinav} ${/^[\d,]+$/.test(d.sonuc ?? '') ? 'puanınız' : 'sonucunuz'} (${beyan})`;
  const denk = d.dogrudan ? `${sonuc} ${puan}` : `${sonuc} ${puan} puana denk`;
  switch (d.durum) {
    case 'TARIH_YOK':
      return { ana: denk, ek: 'sayılması için sınav tarihini girin' };
    case 'TARIH_ILERI':
      return { ana: denk, ek: 'sınav tarihi başvuru tarihinden sonra olduğu için sayılmıyor' };
    case 'SURESI_DOLMUS':
      return { ana: denk, ek: `geçerliliği ${tarihYaz(d.gecerlilikSonu)} tarihinde dolduğu için sayılmıyor` };
    default:
      return { ana: `${sonuc} ${puan} puan olarak sayılıyor`, ek: `${tarihYaz(d.gecerlilikSonu)} tarihine kadar geçerli` };
  }
}

/**
 * Aynı bilginin tek satırı (sonuç kartı ve canlı özet).
 * @param {DilDegerlendirmesi} d
 * @returns {string}
 */
export function dilSinaviMetni(d) {
  const { ana, ek } = dilSinaviMetinleri(d);
  return ek ? `${ana}, ${ek}` : ana;
}
