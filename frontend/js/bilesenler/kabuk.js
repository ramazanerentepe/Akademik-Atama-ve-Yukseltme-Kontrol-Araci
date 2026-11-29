// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Kullanıcı sayfalarının ortak kabuğu: üst çubuktaki kural seti adı ve kural seti yüklenene kadar
 * "Yükleniyor", hata olursa "Tekrar dene" gösterimi. İşaretleme her sayfada statik HTML'dedir.
 */

/**
 * @param {ReturnType<typeof import('../api.js').kuralSetiDeposuOlustur>} depo
 * @param {(veri: any) => void} onHazir veri ilk kez geldiğinde ve her değiştiğinde çağrılır
 */
export function kabuguBagla(depo, onHazir) {
  const ad = document.getElementById('kural-seti-adi');
  const yukleniyor = document.getElementById('yukleniyor');
  const hataKutusu = document.getElementById('kural-seti-hatasi');
  const icerik = document.getElementById('sayfa-icerigi');
  const tekrar = document.getElementById('tekrar-dene');
  tekrar?.addEventListener('click', () => depo.yukle());

  /** @type {any} */
  let sonVeri = null;
  /** @param {import('../api.js').KuralSetiDurumu} durum */
  function guncelle(durum) {
    const { veri, yukleniyor: yukleniyorMu, hata } = durum;
    if (ad) {
      ad.textContent = veri?.ad ?? '';
      ad.hidden = !veri;
    }
    if (yukleniyor) yukleniyor.hidden = !(yukleniyorMu && !veri);
    if (hataKutusu) hataKutusu.hidden = !(hata && !veri) || yukleniyorMu;
    if (icerik) icerik.hidden = !veri;
    if (veri && veri !== sonVeri) {
      sonVeri = veri;
      onHazir(veri);
    }
  }
  depo.abone(guncelle);
  guncelle(depo.durum);
}
