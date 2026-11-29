// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, ikon } from '../yardimcilar.js';

const IKONLAR = { bilgi: 'bilgi', basari: 'onay-daire-bos', uyari: 'uyari', hata: 'hata' };

/**
 * Uyarı kutusu. `tur`: bilgi | basari | uyari | hata. `onKapat` verilirse "Kapat" düğmesi, `eylem` verilirse
 * metin düğmesi eklenir. Hata ve uyarı kutuları varsayılan olarak `role="alert"` taşır.
 * @param {{
 *   tur?: 'bilgi'|'basari'|'uyari'|'hata', icerik: string | Node | (string|Node)[], ikonAdi?: string|false,
 *   onKapat?: () => void, eylem?: { etiket: string, calistir: () => void },
 *   cerceveli?: boolean, sinif?: string, rol?: string|null, ozellikler?: Object<string, any>,
 * }} secenekler
 * @returns {HTMLElement}
 */
export function uyariKutusu({ tur = 'bilgi', icerik, ikonAdi, onKapat, eylem, cerceveli = false, sinif = '', rol, ozellikler }) {
  const varsayilanRol = tur === 'hata' || tur === 'uyari' ? 'alert' : null;
  const eylemler = [];
  if (eylem) {
    eylemler.push(
      el('button', { type: 'button', sinif: 'dugme dugme--kucuk dugme--renk-miras', metin: eylem.etiket, onClick: eylem.calistir }),
    );
  }
  if (onKapat) {
    eylemler.push(
      el('button', { type: 'button', sinif: 'dugme dugme--ikon dugme--renk-miras', 'aria-label': 'Kapat', title: 'Kapat', onClick: onKapat }, ikon('kapat', 'ikon--kucuk')),
    );
  }
  const simge = ikonAdi === false ? null : ikon(ikonAdi ?? IKONLAR[tur]);
  return el(
    'div',
    {
      ...ozellikler,
      sinif: ['uyari-kutusu', `uyari-kutusu--${tur}`, cerceveli && 'uyari-kutusu--cerceveli', sinif].filter(Boolean).join(' '),
      role: rol === undefined ? varsayilanRol : rol,
    },
    simge,
    el('div', { sinif: 'uyari-kutusu__metin' }, icerik),
    eylemler.length > 0 && el('div', { sinif: 'uyari-kutusu__eylem' }, eylemler),
  );
}
