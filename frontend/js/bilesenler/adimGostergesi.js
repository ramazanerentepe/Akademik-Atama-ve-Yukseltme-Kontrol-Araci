// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, ikon } from '../yardimcilar.js';

/**
 * Adım göstergesi: tamamlanan adımlar geri dönmek için düğmedir, etkin adım `aria-current="step"` taşır.
 * Dar ekranda CSS ile dikey dizilir.
 * @param {HTMLOListElement} liste
 * @param {string[]} adlar
 * @param {(sira: number) => void} onSec
 */
export function adimGostergesiBagla(liste, adlar, onSec) {
  /** @type {number} */
  let sonAdim = -1;
  /** @param {number} etkin */
  function guncelle(etkin) {
    if (etkin === sonAdim) return;
    sonAdim = etkin;
    liste.replaceChildren(
      ...adlar.map((ad, sira) => {
        const tamam = sira < etkin;
        const no = el('span', { sinif: 'adimlar__no', 'aria-hidden': 'true' }, tamam ? ikon('onay') : String(sira + 1));
        const icerik = tamam
          ? el('button', { type: 'button', sinif: 'adimlar__dugme', onClick: () => onSec(sira) }, no, el('span', { metin: ad }))
          : el('span', { sinif: 'adimlar__etiket', 'aria-current': sira === etkin ? 'step' : null }, no, el('span', { metin: ad }));
        return el(
          'li',
          { sinif: `adimlar__oge${tamam ? ' adimlar__oge--tamam' : ''}${sira === etkin ? ' adimlar__oge--etkin' : ''}` },
          icerik,
        );
      }),
    );
  }
  return { guncelle, kok: liste.closest('nav') ?? liste };
}
