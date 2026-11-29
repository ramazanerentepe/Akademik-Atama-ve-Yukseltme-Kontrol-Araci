// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

export const ALT_CUBUK_DEGISKENI = '--alt-cubuk-yukseklik';

/**
 * Alt çubuğun gerçek yüksekliğini ölçer ve `--alt-cubuk-yukseklik` CSS değişkenine yazar. Dar ekranda çubuk metni
 * sarınca yükseklik artar; çubuğun üstünde duran canlı özet sabit bir değere göre konumlanırsa örtüşür.
 * Değer CSSOM ile yazılır (satır içi stil özniteliği kullanılmaz, CSP uyumlu). ResizeObserver yoksa
 * CSS'teki varsayılan değer geçerli kalır. Görünmeyen (yüksekliği 0) çubuk yok sayılır.
 * @param {Element|null} cubuk
 * @returns {() => void} izlemeyi bırakır
 */
export function altCubukYuksekliginiIzle(cubuk) {
  if (!cubuk || typeof ResizeObserver !== 'function') return () => {};
  const kok = document.documentElement;
  const olc = () => {
    const yukseklik = Math.ceil(cubuk.getBoundingClientRect().height);
    if (yukseklik > 0) kok.style.setProperty(ALT_CUBUK_DEGISKENI, `${yukseklik}px`);
  };
  const gozlemci = new ResizeObserver(olc);
  gozlemci.observe(cubuk);
  olc();
  return () => {
    gozlemci.disconnect();
    kok.style.removeProperty(ALT_CUBUK_DEGISKENI);
  };
}
