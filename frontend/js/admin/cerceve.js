// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el, kimlikUret } from '../yardimcilar.js';
import { hataMetni } from './yardimcilar.js';

/**
 * Katsayı sayfalarının ortak çerçevesi (eski AdminSayfa): "Yükleniyor", hata kutusu ve içerik.
 * - İçerik yalnızca veri varken görünür; arka plan yenilemesi başarısız olursa içerik ve girilen değerler
 *   korunur, hata "Yeniden dene" ve "Kapat" düğmeli bir uyarı olarak görünür.
 * - `ciz(veri)` veri ilk geldiğinde ve her değiştiğinde çağrılır.
 * İşaretleme sayfadaki `#yukleniyor`, `#sayfa-hatasi` ve `#sayfa-icerigi` öğeleridir.
 * @param {import('./veriDeposu.js').VeriDeposu} depo
 * @param {(veri: any) => void} ciz
 */
export function cerceveyiBagla(depo, ciz) {
  const yukleniyor = /** @type {HTMLElement} */ (document.getElementById('yukleniyor'));
  const hataAlani = /** @type {HTMLElement} */ (document.getElementById('sayfa-hatasi'));
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));
  /** @type {any} */
  let kapatilan = null;
  /** @type {any} */
  let gosterilenHata = null;
  /** @type {any} */
  let sonVeri = null;

  /** @param {import('./veriDeposu.js').VeriDurumu} durum */
  function guncelle(durum) {
    const { veri, hata } = durum;
    yukleniyor.hidden = !(durum.yukleniyor && !veri);
    const hataGorunur = hata && (!veri || kapatilan !== hata);
    if (!hataGorunur) {
      hataAlani.hidden = true;
      hataAlani.replaceChildren();
      gosterilenHata = null;
    } else if (gosterilenHata !== hata || hataAlani.dataset.veriVar !== String(Boolean(veri))) {
      gosterilenHata = hata;
      hataAlani.dataset.veriVar = String(Boolean(veri));
      hataAlani.replaceChildren(
        uyariKutusu({
          tur: 'hata',
          icerik: hataMetni(hata, 'Veri yüklenemedi.'),
          eylem: { etiket: 'Yeniden dene', calistir: () => depo.yukle() },
          onKapat: veri
            ? () => {
                kapatilan = hata;
                guncelle(depo.durum);
              }
            : undefined,
        }),
      );
      hataAlani.hidden = false;
    }
    icerik.hidden = !veri;
    if (veri && veri !== sonVeri) {
      sonVeri = veri;
      ciz(veri);
    }
  }
  depo.abone(guncelle);
  guncelle(depo.durum);
}

/**
 * Etiketli form alanı (`.alan`). Hata metni yardım metninin yerine geçer ve `aria-invalid` işaretlenir.
 * @param {{ etiket: string, ad?: string, tur?: string, otomatik?: string, yardim?: string, ozellikler?: Object<string, any>, cokSatir?: boolean }} secenekler
 */
export function formAlani({ etiket, ad, tur = 'text', otomatik, yardim = '', ozellikler = {}, cokSatir = false }) {
  const kimlik = kimlikUret('alan');
  const yardimKimligi = `${kimlik}-yardim`;
  const girdi = /** @type {HTMLInputElement} */ (
    el(cokSatir ? 'textarea' : 'input', {
      id: kimlik,
      sinif: 'alan__girdi',
      type: cokSatir ? undefined : tur,
      name: ad,
      autocomplete: otomatik,
      'aria-describedby': yardimKimligi,
      ...ozellikler,
    })
  );
  const yardimOgesi = el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: yardim });
  yardimOgesi.hidden = !yardim;
  const kap = el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik, metin: etiket }),
    el('div', { sinif: 'alan__kutu' }, girdi),
    yardimOgesi,
  );
  return {
    kap,
    girdi,
    /** @param {string} hata boşsa yardım metni görünür */
    hataGoster(hata) {
      kap.classList.toggle('alan--hata', Boolean(hata));
      if (hata) girdi.setAttribute('aria-invalid', 'true');
      else girdi.removeAttribute('aria-invalid');
      yardimOgesi.textContent = hata || yardim;
      yardimOgesi.hidden = !(hata || yardim);
    },
  };
}
