// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * `<dialog>` tabanlı modal pencere yardımcıları. Esc (cancel olayı) ve arka plana tıklama pencereyi
 * kapatır; kapanınca odak pencereyi açan öğeye (ya da verilen hedefe) döner.
 */

/** @type {WeakMap<HTMLDialogElement, () => void>} */
const kapanislar = new WeakMap();

/**
 * @param {HTMLDialogElement} pencere
 * @param {{ onKapat?: () => void, odakGeri?: boolean, kapanabilir?: () => boolean }} [secenekler]
 *   `onKapat` her kapanışta (düğme, Esc, arka plan) bir kez çağrılır; `odakGeri: false` odağı geri vermez.
 *   `kapanabilir` false dönerse Esc ve arka plana tıklama pencereyi kapatmaz (düğmeler yine kapatabilir).
 */
export function pencereAc(pencere, { onKapat, odakGeri = true, kapanabilir = () => true } = {}) {
  if (kapanislar.has(pencere)) return;
  const onceki = /** @type {HTMLElement|null} */ (document.activeElement);

  /** @param {Event} olay */
  const iptal = (olay) => {
    olay.preventDefault();
    if (kapanabilir()) pencereKapat(pencere);
  };
  /** @param {MouseEvent} olay */
  const arkaPlan = (olay) => {
    if (olay.target !== pencere || !kapanabilir()) return;
    const kutu = pencere.getBoundingClientRect();
    const disarida =
      olay.clientX < kutu.left || olay.clientX > kutu.right || olay.clientY < kutu.top || olay.clientY > kutu.bottom;
    if (disarida) pencereKapat(pencere);
  };

  pencere.addEventListener('cancel', iptal);
  pencere.addEventListener('click', arkaPlan);
  kapanislar.set(pencere, () => {
    pencere.removeEventListener('cancel', iptal);
    pencere.removeEventListener('click', arkaPlan);
    onKapat?.();
    if (odakGeri && onceki && onceki.isConnected && typeof onceki.focus === 'function') onceki.focus();
  });

  if (typeof pencere.showModal === 'function') {
    try {
      pencere.showModal();
    } catch {
      pencere.setAttribute('open', '');
    }
  } else {
    pencere.setAttribute('open', '');
  }
  // İlk odak: data-ilk-odak işaretli öğe ya da ilk odaklanabilir öğe (showModal desteklenmiyorsa da).
  const ilk = /** @type {HTMLElement|null} */ (
    pencere.querySelector('[data-ilk-odak]') ??
      pencere.querySelector('input:not([type="hidden"]):not([disabled]), select, textarea, button:not([disabled])')
  );
  ilk?.focus();
}

/**
 * Pencereyi kapatır ve kapanış geri çağrısını bir kez çalıştırır.
 * @param {HTMLDialogElement} pencere
 */
export function pencereKapat(pencere) {
  if (typeof pencere.close === 'function' && pencere.open) {
    try {
      pencere.close();
    } catch {
      pencere.removeAttribute('open');
    }
  } else {
    pencere.removeAttribute('open');
  }
  const kapanis = kapanislar.get(pencere);
  kapanislar.delete(pencere);
  kapanis?.();
}

/** @param {HTMLDialogElement} pencere */
export function pencereAcikMi(pencere) {
  return kapanislar.has(pencere);
}
