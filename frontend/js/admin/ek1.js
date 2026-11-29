// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el, ikon } from '../yardimcilar.js';
import { cerceveyiBagla } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { guncelleyiciOlustur, veriDeposuOlustur } from './veriDeposu.js';
import { hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

/** @param {unknown} d */
const bosYazi = (d) => (d === null || d === undefined ? '' : sayiYaz(d));

/** [alan, erişilebilir ad parçası, yer tutucu, sütun başlığı] */
const ALANLAR = /** @type {const} */ ([
  ['min', 'en az', '', 'Yazar sayısı (en az)'],
  ['max', 'en çok', 'açık uçlu', 'Yazar sayısı (en çok)'],
  ['ilkIsim', 'ilk isim', '', 'İlk isim'],
  ['digerleri', 'diğerleri', 'yok', 'Diğerleri'],
]);

/** @typedef {{ min: string, max: string, ilkIsim: string, digerleri: string }} Satir */

/** @param {any[]} kayitli @returns {Satir[]} */
function satirlaraCevir(kayitli) {
  return [...kayitli]
    .sort((a, b) => a.yazarSayisiMin - b.yazarSayisiMin)
    .map((s) => ({
      min: bosYazi(s.yazarSayisiMin),
      max: bosYazi(s.yazarSayisiMax),
      ilkIsim: bosYazi(s.ilkIsim),
      digerleri: bosYazi(s.digerleri),
    }));
}

/**
 * Ek-1 (yazar çarpanları): tüm tablo düzenlenir; "Kaydet" tabloyu bütün olarak PUT eder, sunucu gerekçesi
 * tablonun üstünde görünür ve girilen değerler korunur. Kayıtlı tablo değişince düzenleyici ondan yeniden kurulur.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const depo = veriDeposuOlustur('admin-kural-seti', '/api/admin/kural-seti');
  const guncelle = guncelleyiciOlustur(depo, baglam.bildir);
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));
  const ANAHTAR = 'ek1-tablosu';

  /** @type {any[]} */
  let kayitli = [];
  let kayitliMetin = '';
  /** @type {Satir[]} */
  let satirlar = [];
  let kaydediliyor = false;

  const hataAlani = el('div', { hidden: true });
  const govde = el('tbody', { role: 'rowgroup' });
  const kaydetDugmesi = /** @type {HTMLButtonElement} */ (
    el('button', { type: 'button', sinif: 'dugme dugme--ana', metin: 'Kaydet', onClick: kaydet })
  );
  icerik.replaceChildren(
    hataAlani,
    el(
      'div',
      { sinif: 'admin-tablo-kap' },
      el(
        'table',
        { sinif: 'tablo tablo--yigin', role: 'table', 'aria-label': 'Yazar çarpanları' },
        el(
          'thead',
          { role: 'rowgroup' },
          el(
            'tr',
            { role: 'row' },
            ALANLAR.map(([, , , baslik]) => el('th', { scope: 'col', role: 'columnheader', metin: baslik })),
            el('th', { scope: 'col', role: 'columnheader' }, el('span', { sinif: 'gorunmez', metin: 'İşlemler' })),
          ),
        ),
        govde,
      ),
    ),
    el(
      'div',
      { sinif: 'sira' },
      el('button', { type: 'button', sinif: 'dugme dugme--cerceveli', metin: 'Satır ekle', onClick: satirEkle }),
      kaydetDugmesi,
      el('button', {
        type: 'button',
        sinif: 'dugme',
        metin: 'Değişiklikleri geri al',
        onClick: () => {
          satirlar = satirlaraCevir(kayitli);
          hataGoster('');
          ciz();
        },
      }),
    ),
  );

  /** @param {string} metin */
  function hataGoster(metin) {
    hataAlani.replaceChildren(...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin })] : []));
    hataAlani.hidden = !metin;
  }

  function isaretle() {
    const degisti = JSON.stringify(satirlar) !== JSON.stringify(satirlaraCevir(kayitli));
    baglam?.kaydedilmemis.isaretle(ANAHTAR, degisti ? 'Ek-1 tablosunda kaydedilmemiş düzenlemeler var' : null);
  }

  function ciz() {
    govde.replaceChildren(
      ...satirlar.map((s, i) =>
        el(
          'tr',
          { role: 'row' },
          ALANLAR.map(([alan, ad, ipucu, baslik]) =>
            el(
              'td',
              { role: 'cell', 'data-etiket': baslik },
              el(
                'div',
                { sinif: 'alan__kutu admin-sayi-girdisi admin-sayi-girdisi--genis' },
                el('input', {
                  sinif: 'alan__girdi',
                  type: 'text',
                  inputmode: 'decimal',
                  autocomplete: 'off',
                  'aria-label': `Satır ${i + 1} ${ad}`,
                  placeholder: ipucu || null,
                  value: s[alan],
                  onInput: (/** @type {Event} */ o) => {
                    satirlar[i] = { ...satirlar[i], [alan]: /** @type {HTMLInputElement} */ (o.target).value };
                    isaretle();
                  },
                }),
              ),
            ),
          ),
          el(
            'td',
            { role: 'cell', sinif: 'tablo__islemler admin-orta' },
            el(
              'button',
              {
                type: 'button',
                sinif: 'dugme dugme--ikon dugme--tehlike-metin',
                'aria-label': `Satır ${i + 1} sil`,
                title: `Satır ${i + 1} sil`,
                disabled: satirlar.length <= 1,
                onClick: () => satirSil(i),
              },
              ikon('sil'),
            ),
          ),
        ),
      ),
    );
    isaretle();
  }

  function satirEkle() {
    const son = satirlar[satirlar.length - 1];
    if (!son) {
      satirlar = [{ min: '1', max: '', ilkIsim: '', digerleri: '' }];
    } else {
      const sonMin = sayiCoz(son.min, true);
      const sonMax = son.max.trim() === '' ? null : sayiCoz(son.max, true);
      // Önceki son satır açık uçluysa kapatılır, yeni satır açık uçlu son satır olur.
      const kapali = son.max.trim() === '' && sonMin !== null ? { ...son, max: String(sonMin) } : son;
      const yeniMin = (sonMax ?? sonMin ?? 0) + 1;
      satirlar = [...satirlar.slice(0, -1), kapali, { min: String(yeniMin), max: '', ilkIsim: son.ilkIsim, digerleri: son.digerleri }];
    }
    ciz();
    /** @type {HTMLInputElement|null} */ (govde.querySelector('tr:last-child input'))?.focus();
  }

  /** @param {number} i */
  function satirSil(i) {
    const silinenSon = i === satirlar.length - 1;
    satirlar = satirlar.filter((_, j) => j !== i);
    // Son satır silinirse yeni son satır açık uçlu olur.
    if (silinenSon && satirlar.length > 0) satirlar[satirlar.length - 1] = { ...satirlar[satirlar.length - 1], max: '' };
    ciz();
    const hedef = govde.querySelectorAll('tr')[Math.min(i, satirlar.length - 1)];
    /** @type {HTMLElement|null} */ (hedef?.querySelector('button:not([disabled])') ?? hedef?.querySelector('input'))?.focus();
  }

  async function kaydet() {
    if (kaydediliyor) return;
    const govdeVerisi = [];
    for (let i = 0; i < satirlar.length; i++) {
      const s = satirlar[i];
      const min = sayiCoz(s.min, true);
      const maxBos = s.max.trim() === '';
      const max = maxBos ? null : sayiCoz(s.max, true);
      const ilkIsim = sayiCoz(s.ilkIsim);
      const digerBos = s.digerleri.trim() === '';
      const digerleri = digerBos ? null : sayiCoz(s.digerleri);
      if (min === null || (!maxBos && max === null) || ilkIsim === null || (!digerBos && digerleri === null)) {
        hataGoster(`Satır ${i + 1}: geçerli bir sayı girin`);
        return;
      }
      govdeVerisi.push({ yazarSayisiMin: min, yazarSayisiMax: max, ilkIsim, digerleri });
    }
    kaydediliyor = true;
    kaydetDugmesi.disabled = true;
    try {
      await guncelle('/api/admin/yazar-carpanlari', govdeVerisi, 'PUT');
      hataGoster('');
    } catch (err) {
      hataGoster(hataMetni(err));
    } finally {
      kaydediliyor = false;
      kaydetDugmesi.disabled = false;
    }
  }

  cerceveyiBagla(depo, (veri) => {
    const yeni = veri.yazarCarpanlari ?? [];
    const metin = JSON.stringify(yeni);
    if (metin === kayitliMetin) return;
    // Kayıtlı tablo değişti (kayıt ya da başka yerden güncelleme): düzenleyici kayıtlı tablodan yeniden kurulur.
    kayitli = yeni;
    kayitliMetin = metin;
    satirlar = satirlaraCevir(kayitli);
    hataGoster('');
    ciz();
  });
  depo.dinle();
  const hazir = depo.yukle();
  return { depo, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
