// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Menü düğmesi: `aria-haspopup="menu"` düğmesi ve `role="menu"` listesi. Tıklama ya da Aşağı ok menüyü açar,
 * oklar öğeler arasında gezer, Esc ve dışarı tıklama kapatır (odak düğmeye döner). Öğe seçilince menü kapanır,
 * ardından `eylemler[oge.dataset.eylem]` çalışır.
 * @param {HTMLButtonElement} dugme
 * @param {HTMLElement} liste
 * @param {Object<string, () => void>} eylemler
 */
export function menuBagla(dugme, liste, eylemler) {
  const ogeler = () => /** @type {HTMLElement[]} */ ([...liste.querySelectorAll('[role="menuitem"]')]);
  const acikMi = () => !liste.hidden;

  /** @param {boolean} [odakDugmeye] */
  function kapat(odakDugmeye = false) {
    if (!acikMi()) return;
    liste.hidden = true;
    dugme.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', disariTiklama, true);
    if (odakDugmeye) dugme.focus();
  }

  /** @param {number} [sira] */
  function ac(sira = 0) {
    liste.hidden = false;
    dugme.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', disariTiklama, true);
    const liste2 = ogeler();
    liste2[(sira + liste2.length) % liste2.length]?.focus();
  }

  /** @param {Event} olay */
  function disariTiklama(olay) {
    const hedef = /** @type {Node} */ (olay.target);
    if (!liste.contains(hedef) && !dugme.contains(hedef)) kapat();
  }

  dugme.setAttribute('aria-expanded', 'false');
  dugme.addEventListener('click', () => (acikMi() ? kapat() : ac()));
  dugme.addEventListener('keydown', (olay) => {
    if (olay.key === 'ArrowDown' || olay.key === 'ArrowUp') {
      olay.preventDefault();
      ac(olay.key === 'ArrowDown' ? 0 : -1);
    }
  });

  liste.addEventListener('keydown', (olay) => {
    const tumu = ogeler();
    const sira = tumu.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (olay.key === 'ArrowDown') {
      olay.preventDefault();
      tumu[(sira + 1) % tumu.length]?.focus();
    } else if (olay.key === 'ArrowUp') {
      olay.preventDefault();
      tumu[(sira - 1 + tumu.length) % tumu.length]?.focus();
    } else if (olay.key === 'Home') {
      olay.preventDefault();
      tumu[0]?.focus();
    } else if (olay.key === 'End') {
      olay.preventDefault();
      tumu[tumu.length - 1]?.focus();
    } else if (olay.key === 'Escape') {
      olay.preventDefault();
      kapat(true);
    } else if (olay.key === 'Tab') {
      kapat();
    }
  });

  liste.addEventListener('click', (olay) => {
    const oge = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (olay.target).closest('[role="menuitem"]'));
    if (!oge) return;
    kapat(true);
    eylemler[oge.dataset.eylem ?? '']?.();
  });

  return { kapat, ac };
}
