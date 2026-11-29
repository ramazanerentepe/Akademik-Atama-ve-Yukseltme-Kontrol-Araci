// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el } from '../yardimcilar.js';

/**
 * Kısa süreli bildirim (snackbar). Aynı anda tek bildirim görünür; yenisi eskisinin yerini alır.
 * Bildirim alanı canlı bölgedir (role="status"), metin ekran okuyucuya duyurulur.
 * Üzerine gelince ya da odaklanınca süre durur; dışarıya tıklamak kapatmaz.
 */

const VARSAYILAN_SURE = 6000;

/** @type {{ oge: HTMLElement, kapat: () => void } | null} */
let etkin = null;

function alanAl() {
  let alan = document.getElementById('bildirimler');
  if (!alan) {
    alan = el('div', { id: 'bildirimler', sinif: 'bildirim-alani yazdirma-gizle', role: 'status', 'aria-live': 'polite' });
    document.body.append(alan);
  }
  return alan;
}

/**
 * @param {{ metin: string, eylem?: { etiket: string, calistir: () => void }, sure?: number, onKapandi?: () => void }} secenekler
 * @returns {() => void} bildirimi kapatır
 */
export function bildirimGoster({ metin, eylem, sure = VARSAYILAN_SURE, onKapandi }) {
  etkin?.kapat();
  const alan = alanAl();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let zamanlayici;
  let kapandi = false;

  const kapat = () => {
    if (kapandi) return;
    kapandi = true;
    clearTimeout(zamanlayici);
    oge.remove();
    if (etkin?.oge === oge) etkin = null;
    onKapandi?.();
  };
  const baslat = () => {
    clearTimeout(zamanlayici);
    zamanlayici = setTimeout(kapat, sure);
  };
  const durdur = () => clearTimeout(zamanlayici);

  const oge = el(
    'div',
    { sinif: 'bildirim', onMouseenter: durdur, onMouseleave: baslat, onFocusin: durdur, onFocusout: baslat },
    el('span', { sinif: 'bildirim__metin', metin }),
    eylem &&
      el('button', {
        type: 'button',
        sinif: 'dugme dugme--kucuk',
        metin: eylem.etiket,
        onClick: () => {
          eylem.calistir();
          kapat();
        },
      }),
  );
  alan.append(oge);
  etkin = { oge, kapat };
  baslat();
  return kapat;
}

/** Görünen bildirimi kapatır. */
export function bildirimiKapat() {
  etkin?.kapat();
}
