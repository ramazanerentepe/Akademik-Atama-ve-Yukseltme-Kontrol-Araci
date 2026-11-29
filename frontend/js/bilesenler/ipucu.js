// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, ikon, kimlikUret } from '../yardimcilar.js';

/**
 * Tam açıklamayı gösteren, klavyeyle odaklanabilen "i" düğmesi. Metin üzerine gelince, odakta ve
 * dokunuşta (tıklama) görünür; Esc ile gizlenir. Düğmenin erişilebilir açıklaması ipucu metnidir.
 * @param {string} etiketMetni
 * @param {string} metin
 * @returns {HTMLElement}
 */
export function ipucuDugmesi(etiketMetni, metin) {
  const balonKimligi = kimlikUret('ipucu');
  const kap = el('span', { sinif: 'ipucu' });
  const dugme = el(
    'button',
    {
      type: 'button',
      sinif: 'dugme dugme--ikon',
      'aria-label': `${etiketMetni}: açıklama`,
      'aria-describedby': balonKimligi,
      onClick: () => {
        kap.classList.remove('ipucu--kapali');
        kap.classList.toggle('ipucu--acik');
      },
      onKeydown: (/** @type {KeyboardEvent} */ olay) => {
        if (olay.key === 'Escape') {
          kap.classList.remove('ipucu--acik');
          kap.classList.add('ipucu--kapali');
        }
      },
      onBlur: () => kap.classList.remove('ipucu--acik', 'ipucu--kapali'),
    },
    ikon('bilgi', 'ikon--kucuk'),
  );
  kap.addEventListener('mouseleave', () => kap.classList.remove('ipucu--kapali'));
  kap.append(dugme, el('span', { id: balonKimligi, role: 'tooltip', sinif: 'ipucu__balon', metin }));
  return kap;
}
