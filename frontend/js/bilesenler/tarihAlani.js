// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { tarihHatasi, yariYilMi } from '../hesap/tarihSinirlari.js';
import { el, kimlikUret } from '../yardimcilar.js';

/** Tarih girdisi → sınırlarını ve uyarısını yenileyen işlev. @type {WeakMap<Element, () => void>} */
const yenileyiciler = new WeakMap();

/**
 * Kaptaki tarih alanlarının sınırlarını yeniden okur; bir tarih diğerinin sınırıysa (ör. doktora → doçentlik)
 * değişiklikten sonra çağrılır.
 * @param {Element} kap
 */
export function tarihSinirlariniYenile(kap) {
  for (const girdi of kap.querySelectorAll('input[type="date"]')) yenileyiciler.get(girdi)?.();
}

/**
 * Etiketli tarih girdisi (`YYYY-MM-DD`). Sınır dışındaki tarih takvimde seçilemez; elle yazılırsa nedeni alanın
 * altında yazar ve '' (girilmemiş) bildirilir. Boşaltılınca da '' bildirilir.
 * @param {{
 *   etiketMetni: string, deger: string, zorunlu?: boolean, yardim?: string, onDegis: (deger: string) => void,
 *   sinir: () => import('../hesap/tarihSinirlari.js').TarihSiniri, hedef?: string,
 * }} p
 */
export function tarihAlani({ etiketMetni, deger, zorunlu = false, yardim, onDegis, sinir, hedef }) {
  const kimlik = kimlikUret('tarih');
  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: kimlik,
      type: 'date',
      sinif: 'alan__girdi',
      required: zorunlu,
      'aria-describedby': `${kimlik}-yardim`,
      value: deger ?? '',
    })
  );
  const aciklama = el('p', { sinif: 'alan__yardim', id: `${kimlik}-yardim` });
  const kok = el(
    'div',
    { sinif: 'alan', veri: hedef ? { hedef } : {} },
    el('label', { sinif: 'alan__etiket', for: kimlik }, etiketMetni, zorunlu && el('span', { sinif: 'alan__zorunlu', 'aria-hidden': 'true', metin: ' *' })),
    el('div', { sinif: 'alan__kutu' }, girdi),
    aciklama,
  );

  /** Sınırları ve uyarıyı günceller. @returns {string|null} hata */
  function yenile() {
    const s = sinir();
    // Yalnız değişince yazılır: Chrome, min / max yeniden atanınca elle yazılmakta olan tarihi siler.
    if (girdi.min !== s.min) girdi.min = s.min;
    if (girdi.max !== s.max) girdi.max = s.max;
    const hata = tarihHatasi(girdi.value, s);
    // Yıl yazılırken (ör. 2015 için 0002, 0020 …) uyarı gösterilmez; alandan çıkınca gösterilir.
    const goster = hata !== null && !(yariYilMi(girdi.value) && document.activeElement === girdi);
    kok.classList.toggle('alan--hata', goster);
    if (goster) girdi.setAttribute('aria-invalid', 'true');
    else girdi.removeAttribute('aria-invalid');
    const metin = (goster ? hata : yardim) ?? '';
    if (aciklama.textContent !== metin) aciklama.textContent = metin;
    aciklama.hidden = !metin;
    return hata;
  }
  // En son bildirilen değer: bağlı olduğu tarih değişince geçerliliği değişen alan yeni durumunu kendisi bildirir.
  let bildirilen = deger ?? '';
  function bildir() {
    const yeni = yenile() === null ? girdi.value : '';
    if (yeni === bildirilen) return;
    bildirilen = yeni;
    onDegis(yeni);
  }
  girdi.addEventListener('input', bildir);
  girdi.addEventListener('change', bildir);
  girdi.addEventListener('blur', yenile);
  yenileyiciler.set(girdi, bildir);
  yenile();
  return kok;
}
