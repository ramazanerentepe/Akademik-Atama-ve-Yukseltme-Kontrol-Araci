// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, kimlikUret } from '../yardimcilar.js';

/**
 * Etiketli açılır seçim; ilk seçenek boş "Seçin"dir ve '' bildirir.
 * @param {{ etiketMetni: string, deger: any, secenekler: Node[], yardim?: string, zorunlu?: boolean, onDegis: (deger: string) => void }} p
 */
export function secimAlani({ etiketMetni, deger, secenekler, yardim, zorunlu = false, onDegis }) {
  const kimlik = kimlikUret('secim');
  const secici = /** @type {HTMLSelectElement} */ (
    el(
      'select',
      { id: kimlik, sinif: 'alan__girdi', required: zorunlu, 'aria-describedby': yardim ? `${kimlik}-yardim` : undefined },
      el('option', { value: '', metin: 'Seçin' }),
      secenekler,
    )
  );
  secici.value = deger ?? '';
  // Kayıttaki değer listede yoksa (ör. kural setinden kaldırılmış sınav) "Seçin" gösterilir.
  if (secici.selectedIndex === -1) secici.value = '';
  secici.addEventListener('change', () => onDegis(secici.value));
  return el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik }, etiketMetni, zorunlu && el('span', { sinif: 'alan__zorunlu', 'aria-hidden': 'true', metin: ' *' })),
    el('div', { sinif: 'alan__kutu' }, secici),
    yardim && el('p', { sinif: 'alan__yardim', id: `${kimlik}-yardim`, metin: yardim }),
  );
}
