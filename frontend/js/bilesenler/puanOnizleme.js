// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { puanOnizle } from '../hesap/hesap.js';
import { sayiMetni } from '../yardimcilar.js';
import { uyariKutusu } from './uyari.js';

/**
 * Taslak faaliyetin tek başına puanını (tavanlar uygulanmadan önce) ve formülünü gösteren kutu.
 * Hesap hata verirse hata metni uyarı olarak görünür. Kutu canlı bölge değildir; çevresi `aria-live` taşır.
 * @param {any} faaliyet
 * @param {any} kuralSeti
 * @returns {HTMLElement}
 */
export function puanOnizleme(faaliyet, kuralSeti) {
  const sonuc = puanOnizle(faaliyet, kuralSeti);
  if (sonuc.hata) {
    return uyariKutusu({ tur: 'uyari', icerik: sonuc.hata, rol: null, sinif: 'puan-onizleme' });
  }
  const metin = `Bu faaliyetin puanı (tavanlardan önce): ${sayiMetni(sonuc.hamPuan)}${sonuc.aciklama ? ` (${sonuc.aciklama})` : ''}`;
  return uyariKutusu({ tur: 'bilgi', icerik: metin, rol: null, sinif: 'puan-onizleme' });
}
