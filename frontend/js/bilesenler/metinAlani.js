// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, kimlikUret } from '../yardimcilar.js';

/**
 * Etiketli metin girdisi; `cokSatir` ise metin kutusu.
 * @param {{ etiketMetni: string, deger: any, yardim?: string, zorunlu?: boolean, cokSatir?: boolean, onDegis: (deger: string) => void }} p
 */
export function metinAlani({ etiketMetni, deger, yardim, zorunlu = false, cokSatir = false, onDegis }) {
  const kimlik = kimlikUret('metin');
  const girdi = /** @type {HTMLInputElement|HTMLTextAreaElement} */ (
    el(cokSatir ? 'textarea' : 'input', {
      id: kimlik,
      sinif: 'alan__girdi',
      type: cokSatir ? undefined : 'text',
      rows: cokSatir ? 2 : undefined,
      maxlength: cokSatir ? 1000 : 200,
      required: zorunlu, 'aria-describedby': yardim ? `${kimlik}-yardim` : undefined,
      value: typeof deger === 'string' ? deger : '',
    })
  );
  girdi.addEventListener('input', () => onDegis(girdi.value));
  return el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik }, etiketMetni, zorunlu && el('span', { sinif: 'alan__zorunlu', 'aria-hidden': 'true', metin: ' *' })),
    el('div', { sinif: 'alan__kutu' }, girdi),
    yardim && el('p', { sinif: 'alan__yardim', id: `${kimlik}-yardim`, metin: yardim }),
  );
}
