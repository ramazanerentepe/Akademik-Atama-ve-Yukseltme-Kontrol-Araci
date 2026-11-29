// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, kimlikUret, sayiMetni } from '../yardimcilar.js';
import { kosulIlerleme } from './kosulIlerleme.js';

/**
 * Genel toplam ve her koşul için ilerleme satırı. `kompakt` (dar ekran) iken ekranın altında
 * "Toplam X · n/m koşul" başlıklı açılır-kapanır çubuktur. "Sadece eksikler" seçimi ve açık/kapalı durumu
 * güncellemeler arasında korunur. Değişen toplam, gizli bir canlı bölgeyle duyurulur.
 * @param {{ kompakt?: boolean }} [secenekler]
 */
export function canliOzetOlustur({ kompakt = false } = {}) {
  let sadeceEksik = false;
  /** @type {any} */
  let sonRapor = null;
  let sonDuyuru = '';

  const anahtarKimligi = kimlikUret('sadece-eksik');
  const toplam = el('p', { sinif: 'genel-toplam sayi' });
  const anahtar = /** @type {HTMLInputElement} */ (
    el('input', {
      type: 'checkbox',
      role: 'switch',
      sinif: 'anahtar',
      id: anahtarKimligi,
      onChange: () => {
        sadeceEksik = anahtar.checked;
        listeyiCiz();
      },
    })
  );
  const liste = el('div', { sinif: 'yigin canli-ozet__liste' });
  const duyuru = el('p', { sinif: 'gorunmez', role: 'status', 'aria-live': 'polite' });
  const icerik = el(
    'div',
    { sinif: 'yigin' },
    el('p', { sinif: 'kucuk kalin soluk', metin: 'Genel toplam' }),
    toplam,
    el('label', { sinif: 'onay', for: anahtarKimligi }, anahtar, el('span', { metin: 'Sadece eksikler' })),
    liste,
  );

  const ozet = el('summary', { sinif: 'canli-ozet__cubuk' });
  const kok = kompakt
    ? el(
        'section',
        { sinif: 'canli-ozet canli-ozet--kompakt', 'aria-label': 'Canlı özet' },
        el('details', { sinif: 'akordeon' }, ozet, el('div', { sinif: 'akordeon__icerik canli-ozet__kaydir' }, icerik)),
        duyuru,
      )
    : el('section', { sinif: 'kart kart--sikisik canli-ozet canli-ozet--yan', 'aria-label': 'Canlı özet' }, icerik, duyuru);

  function listeyiCiz() {
    if (!sonRapor) return;
    const sonuclar = sonRapor.kosulSonuclari.filter((/** @type {any} */ k) => !sadeceEksik || !k.saglandi);
    liste.replaceChildren(
      ...(sonuclar.length === 0 ? [el('p', { sinif: 'kucuk soluk', metin: 'Eksik koşul yok.' })] : sonuclar.map(kosulIlerleme)),
    );
  }

  /** @param {any|null} rapor */
  function guncelle(rapor) {
    sonRapor = rapor;
    kok.hidden = !rapor;
    if (!rapor) return;
    const saglanan = rapor.kosulSonuclari.filter((/** @type {any} */ k) => k.saglandi).length;
    const tumu = rapor.kosulSonuclari.length;
    toplam.textContent = sayiMetni(rapor.genelToplam);
    ozet.textContent = `Toplam ${sayiMetni(rapor.genelToplam)} · ${saglanan}/${tumu} koşul`;
    listeyiCiz();
    const metin = `Genel toplam ${sayiMetni(rapor.genelToplam)}, ${tumu} koşuldan ${saglanan} tanesi sağlandı`;
    if (sonDuyuru && metin !== sonDuyuru) duyuru.textContent = metin;
    sonDuyuru = metin;
  }

  return { kok, guncelle };
}
