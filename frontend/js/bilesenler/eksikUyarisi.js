// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, ikon, kimlikUret, yerlestir } from '../yardimcilar.js';

/**
 * Eksik ilerlemede ekranın üstünde duran uyarı. Tıklanınca geçilen adımların eksikleri, yeri ve nedeniyle
 * kutular halinde açılır; "Yerine git" ilgili alana götürür. Liste boşsa uyarı gizlenir.
 * @param {HTMLElement} kap
 * @param {string[]} adimAdlari
 * @param {(eksik: import('../hesap/eksikler.js').Eksik) => void} onGit
 */
export function eksikUyarisiBagla(kap, adimAdlari, onGit) {
  const panelKimligi = kimlikUret('eksik-paneli');
  const sayi = el('span', { sinif: 'kalin' });
  const eylem = el('span', { sinif: 'eksik-uyarisi__eylem' });
  const panel = el('div', { id: panelKimligi, sinif: 'eksik-uyarisi__panel', hidden: true });
  const dugme = el(
    'button',
    { type: 'button', sinif: 'eksik-uyarisi__dugme', 'aria-expanded': 'false', 'aria-controls': panelKimligi, onClick: () => ayarla(panel.hidden) },
    ikon('uyari'),
    sayi,
    eylem,
  );
  const duyuru = el('p', { sinif: 'gorunmez', role: 'status' });
  kap.replaceChildren(dugme, panel, duyuru);
  let imza = '';

  /** @param {boolean} acik */
  function ayarla(acik) {
    panel.hidden = !acik;
    dugme.setAttribute('aria-expanded', String(acik));
    eylem.textContent = acik ? 'Eksikleri gizle' : 'Eksikleri göster';
  }

  /** @param {import('../hesap/eksikler.js').Eksik} e */
  const kutu = (e) =>
    el(
      'li',
      { sinif: 'eksik-kutusu' },
      el('p', { sinif: 'kalin', metin: e.ad }),
      e.aciklama && el('p', { sinif: 'ufak soluk kirpik', title: e.aciklama, metin: e.aciklama }),
      el('ul', { sinif: 'kucuk eksik-kutusu__nedenler' }, e.nedenler.map((n) => el('li', { metin: n }))),
      el('button', {
        type: 'button',
        sinif: 'dugme dugme--cerceveli dugme--kucuk',
        'aria-label': `Yerine git: ${e.ad}`,
        metin: 'Yerine git',
        onClick: () => {
          ayarla(false);
          onGit(e);
        },
      }),
    );

  ayarla(false);
  return {
    ayarla,
    /** @param {import('../hesap/eksikler.js').Eksik[]} eksikler */
    guncelle(eksikler) {
      kap.hidden = eksikler.length === 0;
      const yeni = JSON.stringify(eksikler);
      if (yeni === imza) return;
      imza = yeni;
      if (eksikler.length === 0) {
        ayarla(false);
        duyuru.textContent = 'Eksik kalmadı';
        return;
      }
      sayi.textContent = `${eksikler.length} eksik var, sonuç olumsuz olacak`;
      duyuru.textContent = sayi.textContent;
      const adimlar = [...new Set(eksikler.map((e) => e.adim))];
      yerlestir(
        panel,
        adimlar.map((adim) => {
          const grup = eksikler.filter((e) => e.adim === adim);
          return el(
            'section',
            { 'aria-label': `${adim + 1}. adım eksikleri` },
            el('h2', { sinif: 'baslik-4', metin: `${adim + 1}. adım: ${adimAdlari[adim]} (${grup.length})` }),
            el('ul', { sinif: 'eksik-uyarisi__kutular' }, grup.map(kutu)),
          );
        }),
      );
    },
  };
}
