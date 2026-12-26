// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { el, kimlikUret } from '../yardimcilar.js';

const kucuk = (/** @type {unknown} */ metin) => String(metin ?? '').toLocaleLowerCase('tr');

function yildiz() {
  return el('span', {
    sinif: 'cip cip--cerceveli cip--ikincil yildiz',
    role: 'img',
    'aria-label': 'Başlıca eser olabilir',
    title: 'Başlıca eser olabilir',
    metin: '★',
  });
}

/** @param {any} tur */
function turMetni(tur) {
  // Aradaki boşluk, erişilebilir adda kod ile adın bitişmemesi içindir (esnek kutuda görünmez).
  return el('span', { sinif: 'tur-metni' }, el('span', { sinif: 'tur-metni__kod', metin: tur.kod }), ' ', el('span', { sinif: 'tur-metni__ad', metin: tur.ad }));
}

/**
 * Arama metnine göre türleri süzer (kod ya da ad, büyük/küçük harf duyarsız).
 * @param {any[]} turler
 * @param {string} aranan
 */
export function turSuz(turler, aranan) {
  const a = kucuk(aranan.trim());
  if (!a) return turler;
  return turler.filter((t) => kucuk(t.kod).includes(a) || kucuk(t.ad).includes(a));
}

/**
 * Faaliyet türü seçici: üstte tüm türlerde (kod + ad) arama yapan açılır liste (ARIA combobox),
 * altında kategori çipleri; seçilen kategorinin türleri kompakt listede görünür.
 * `baslicaEserKodlari`ndaki türlerde ★ bulunur.
 * @param {{
 *   kategoriler: { kod: string, ad: string }[],
 *   turler: { kod: string, ad: string, kategori: string, aktif?: boolean }[],
 *   baslicaEserKodlari?: Set<string>,
 *   onSec: (tur: any) => void,
 * }} props
 */
export function faaliyetSecici({ kategoriler, turler, baslicaEserKodlari = new Set(), onSec }) {
  const aktifler = turler.filter((t) => t.aktif !== false);
  /** @type {string|null} */
  let seciliKategori = null;
  /** @type {any[]} */
  let gorunen = [];
  let etkinSira = -1;

  const girdiKimligi = kimlikUret('faaliyet-ara');
  const listeKimligi = kimlikUret('faaliyet-secenekleri');
  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: girdiKimligi,
      type: 'text',
      sinif: 'alan__girdi',
      role: 'combobox',
      autocomplete: 'off',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': listeKimligi,
    })
  );
  const liste = el('ul', { id: listeKimligi, role: 'listbox', sinif: 'secenek-listesi', 'aria-label': 'Faaliyet türleri', hidden: true });

  function kapat() {
    liste.hidden = true;
    girdi.setAttribute('aria-expanded', 'false');
    girdi.removeAttribute('aria-activedescendant');
    etkinSira = -1;
  }

  function listeyiCiz() {
    gorunen = turSuz(aktifler, girdi.value);
    liste.replaceChildren();
    if (gorunen.length === 0) {
      liste.append(el('li', { sinif: 'secenek-listesi__bos', role: 'presentation', metin: 'Eşleşen faaliyet türü yok.' }));
    }
    gorunen.forEach((tur, sira) => {
      liste.append(
        el(
          'li',
          {
            id: `${listeKimligi}-${sira}`,
            role: 'option',
            sinif: 'secenek-listesi__oge',
            'aria-selected': 'false',
            onMousedown: (/** @type {Event} */ o) => o.preventDefault(),
            onClick: () => sec(tur),
          },
          turMetni(tur),
          baslicaEserKodlari.has(tur.kod) && yildiz(),
        ),
      );
    });
    liste.hidden = false;
    girdi.setAttribute('aria-expanded', 'true');
    etkinlestir(-1);
  }

  /** @param {number} sira */
  function etkinlestir(sira) {
    etkinSira = sira;
    liste.querySelectorAll('[role="option"]').forEach((oge, i) => oge.setAttribute('aria-selected', String(i === sira)));
    if (sira >= 0) {
      const oge = document.getElementById(`${listeKimligi}-${sira}`);
      girdi.setAttribute('aria-activedescendant', `${listeKimligi}-${sira}`);
      oge?.scrollIntoView?.({ block: 'nearest' });
    } else {
      girdi.removeAttribute('aria-activedescendant');
    }
  }

  /** @param {any} tur */
  function sec(tur) {
    kapat();
    girdi.value = '';
    onSec(tur);
  }

  girdi.addEventListener('input', listeyiCiz);
  girdi.addEventListener('click', () => {
    if (liste.hidden) listeyiCiz();
  });
  girdi.addEventListener('blur', () => {
    kapat();
    girdi.value = '';
  });
  girdi.addEventListener('keydown', (olay) => {
    if (olay.key === 'ArrowDown' || olay.key === 'ArrowUp') {
      olay.preventDefault();
      if (liste.hidden) listeyiCiz();
      if (gorunen.length === 0) return;
      const adim = olay.key === 'ArrowDown' ? 1 : -1;
      const yeni = etkinSira < 0 ? (adim > 0 ? 0 : gorunen.length - 1) : (etkinSira + adim + gorunen.length) % gorunen.length;
      etkinlestir(yeni);
    } else if (olay.key === 'Enter') {
      if (!liste.hidden && etkinSira >= 0) {
        olay.preventDefault();
        sec(gorunen[etkinSira]);
      }
    } else if (olay.key === 'Escape') {
      if (!liste.hidden) {
        olay.preventDefault();
        kapat();
      } else {
        girdi.value = '';
      }
    }
  });

  const ciplerKap = el('div', { sinif: 'kategori-cipleri', role: 'group', 'aria-label': 'Kategoriler' });
  const kategoriListesi = el('div', { sinif: 'kategori-listesi' });

  function kategoriCiz() {
    ciplerKap.replaceChildren(
      ...kategoriler.map((k) =>
        el('button', {
          type: 'button',
          sinif: 'cip',
          'aria-label': `${k.kod} — ${k.ad}`,
          'aria-pressed': String(seciliKategori === k.kod),
          title: k.ad,
          metin: k.kod,
          onClick: () => {
            seciliKategori = seciliKategori === k.kod ? null : k.kod;
            kategoriCiz();
          },
        }),
      ),
    );
    const kategori = kategoriler.find((k) => k.kod === seciliKategori);
    kategoriListesi.replaceChildren();
    if (!kategori) return;
    const turListesi = aktifler.filter((t) => t.kategori === seciliKategori);
    kategoriListesi.append(
      el('h3', { sinif: 'baslik-4', metin: `${kategori.kod} — ${kategori.ad}` }),
      turListesi.length === 0
        ? el('p', { sinif: 'tur-listesi tur-listesi--bos soluk', metin: 'Bu kategoride faaliyet türü yok.' })
        : el(
            'ul',
            { sinif: 'tur-listesi' },
            turListesi.map((tur) =>
              el(
                'li',
                null,
                el('button', { type: 'button', sinif: 'tur-listesi__oge', onClick: () => onSec(tur) }, turMetni(tur), baslicaEserKodlari.has(tur.kod) && yildiz()),
              ),
            ),
          ),
    );
  }
  kategoriCiz();

  const kok = el(
    'div',
    { sinif: 'faaliyet-secici yigin' },
    el(
      'div',
      { sinif: 'alan secici' },
      el('label', { sinif: 'alan__etiket', for: girdiKimligi, metin: 'Tablo 1 içindeki makale, bildiri, kitap, atıf, proje veya patent kaydını ara (kod veya ad)' }),
      el('div', { sinif: 'alan__kutu' }, girdi),
      liste,
    ),
    el('div', { sinif: 'yigin yigin--dar' }, el('p', { sinif: 'kucuk kalin soluk', metin: 'Ya da kategoriye göre seçin' }), ciplerKap),
    kategoriListesi,
  );

  return { kok, girdi };
}
