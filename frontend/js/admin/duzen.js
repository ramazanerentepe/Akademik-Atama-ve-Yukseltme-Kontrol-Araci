// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { bildirimGoster } from '../bilesenler/bildirim.js';
import { pencereAc, pencereAcikMi, pencereKapat } from '../bilesenler/pencere.js';
import { el } from '../yardimcilar.js';
import { oturumaAbone, oturumSuresiDolduMu, oturumuKapat, SURE_DOLDU_MESAJI, tokenOku } from './oturum.js';

export const GIRIS_ADRESI = '/admin/giris.html';

/** Pencere düzeyindeki dinlemeler; testlerde sayfalar arası sızmasın diye topluca bırakılabilir. */
const denetimler = new Set();

/** Yalnızca testler için: açılmış düzenlerin pencere dinlemelerini bırakır. */
export function duzenleriKapat() {
  denetimler.forEach((d) => d.abort());
  denetimler.clear();
}

/** @param {string} adres */
const varsayilanGit = (adres) => window.location.replace(adres);

/**
 * Giriş sayfasının adresi: `sonra` girişten sonra dönülecek sayfa, `doldu` oturum süresi doldu iletisi.
 * @param {{ sonra?: string, doldu?: boolean }} [secenekler]
 */
export function girisAdresi({ sonra, doldu = false } = {}) {
  const parametreler = new URLSearchParams();
  if (sonra) parametreler.set('sonra', sonra);
  if (doldu) parametreler.set('oturum', 'doldu');
  const sorgu = parametreler.toString();
  return sorgu ? `${GIRIS_ADRESI}?${sorgu}` : GIRIS_ADRESI;
}

/**
 * Düzenleyicilerin bildirdiği kaydedilmemiş değişiklikler. `mesaj` null ise o anahtar için değişiklik yoktur.
 */
export function kaydedilmemisDeposuOlustur() {
  /** @type {Map<string, string>} */
  const kayitlar = new Map();
  return {
    /** @param {string} anahtar @param {string|null} mesaj */
    isaretle(anahtar, mesaj) {
      if (mesaj) kayitlar.set(anahtar, mesaj);
      else kayitlar.delete(anahtar);
    },
    mesajlar: () => [...kayitlar.values()],
    varMi: () => kayitlar.size > 0,
  };
}

/** @typedef {ReturnType<typeof kaydedilmemisDeposuOlustur>} KaydedilmemisDeposu */

/**
 * @typedef {{
 *   kaydedilmemis: KaydedilmemisDeposu,
 *   bildir: (metin: string) => void,
 *   git: (adres: string) => void,
 * }} AdminBaglami
 */

/**
 * Korumalı yönetim sayfalarının ortak kısmı (eski AdminKorumasi + AdminDuzen):
 * - Token yoksa giriş sayfasına yönlendirir (`sonra` = bu sayfa) ve null döner.
 * - Dar ekranda menü düğmesi yan menüyü açar/kapatır (Esc kapatır, odak düğmeye döner).
 * - Bir istek 401 dönerse sayfa kapatılmaz: "Oturum süresi doldu" penceresi kaydedilmemiş değişiklikleri listeler;
 *   "Girişe git" ile oturum ve yönetim önbelleği silinir, sayfa içeriği temizlenir, giriş sayfası iletiyi gösterir.
 * - Kaydedilmemiş değişiklik varken sayfadan ayrılmak (`beforeunload`) uyarı verir; menüdeki bağlantılar ve
 *   Çıkış önce onay penceresi açar.
 * - Çıkışta token ve önbellek silinir, içerik temizlenir; geri tuşuyla önbellekten (bfcache) dönülen sayfa
 *   token yoksa giriş sayfasına gider.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 * @returns {AdminBaglami | null}
 */
export function adminDuzeniBaslat({ git = varsayilanGit } = {}) {
  const buSayfa = () => window.location.pathname + window.location.search;
  if (!tokenOku()) {
    git(girisAdresi({ sonra: buSayfa() }));
    return null;
  }
  // Oturum var: korumalı sayfa artık çizilebilir (CSS, bu işaret gelene kadar gövdeyi gizler).
  document.documentElement.setAttribute('data-oturum', '');

  const kaydedilmemis = kaydedilmemisDeposuOlustur();
  const denetim = new AbortController();
  denetimler.add(denetim);
  const { signal } = denetim;
  let ayrilmaOnaylandi = false;
  const icerik = document.getElementById('ana-icerik');

  /** Önceki adminin verisi sayfada (ve geri tuşu önbelleğinde) kalmasın. */
  function icerigiTemizle() {
    document.documentElement.removeAttribute('data-oturum');
    icerik?.replaceChildren();
  }

  /** @param {string} adres */
  function ayril(adres) {
    ayrilmaOnaylandi = true;
    git(adres);
  }

  function cik() {
    oturumuKapat();
    icerigiTemizle();
    ayril(GIRIS_ADRESI);
  }

  // ----- Menü (dar ekranda açılır) -----
  const govde = document.querySelector('.admin-govde');
  const menuDugmesi = /** @type {HTMLButtonElement|null} */ (document.getElementById('menu-dugmesi'));
  const menu = document.getElementById('yonetim-menusu');
  /** @param {boolean} acik @param {boolean} [odakDugmeye] */
  function menuAyarla(acik, odakDugmeye = false) {
    govde?.classList.toggle('admin-govde--menu-acik', acik);
    menuDugmesi?.setAttribute('aria-expanded', String(acik));
    menuDugmesi?.setAttribute('aria-label', acik ? 'Menüyü kapat' : 'Menüyü aç');
    if (acik) menu?.querySelector('a, button')?.focus?.();
    else if (odakDugmeye) menuDugmesi?.focus();
  }
  menuDugmesi?.addEventListener('click', () => menuAyarla(menuDugmesi.getAttribute('aria-expanded') !== 'true'));
  menu?.addEventListener('keydown', (olay) => {
    if (olay.key === 'Escape' && menuDugmesi?.getAttribute('aria-expanded') === 'true') {
      olay.preventDefault();
      menuAyarla(false, true);
    }
  });

  // ----- Kaydedilmemiş değişiklik onayı -----
  const onayMetni = el('p', { sinif: 'pencere__metin', id: 'ayrilma-metin' });
  const onayListesi = el('ul', { sinif: 'admin-degisiklik-listesi' });
  /** @type {() => void} */
  let onayEylemi = () => {};
  const ayrilmaPenceresi = /** @type {HTMLDialogElement} */ (
    el(
      'dialog',
      { sinif: 'pencere', id: 'ayrilma-penceresi', 'aria-labelledby': 'ayrilma-baslik', 'aria-describedby': 'ayrilma-metin' },
      el('h2', { sinif: 'pencere__baslik', id: 'ayrilma-baslik', metin: 'Kaydedilmemiş değişiklikler var' }),
      el('div', { sinif: 'pencere__govde yigin yigin--dar' }, onayMetni, onayListesi),
      el(
        'div',
        { sinif: 'pencere__eylemler' },
        el('button', {
          type: 'button',
          sinif: 'dugme',
          metin: 'Sayfada kal',
          'data-ilk-odak': true,
          onClick: () => pencereKapat(ayrilmaPenceresi),
        }),
        el('button', {
          type: 'button',
          sinif: 'dugme dugme--tehlike',
          metin: 'Değişiklikleri at',
          onClick: () => {
            pencereKapat(ayrilmaPenceresi);
            onayEylemi();
          },
        }),
      ),
    )
  );

  /**
   * Kaydedilmemiş değişiklik yoksa eylemi hemen çalıştırır, varsa önce onay ister.
   * @param {string} metin
   * @param {() => void} eylem
   */
  function onayliCalistir(metin, eylem) {
    if (!kaydedilmemis.varMi()) {
      eylem();
      return;
    }
    onayMetni.textContent = metin;
    onayListesi.replaceChildren(...kaydedilmemis.mesajlar().map((m) => el('li', { metin: m })));
    onayEylemi = eylem;
    pencereAc(ayrilmaPenceresi);
  }

  menu?.addEventListener('click', (olay) => {
    const bag = /** @type {HTMLElement} */ (olay.target).closest('a[href]');
    if (!bag) return;
    menuAyarla(false);
    if (!kaydedilmemis.varMi()) return;
    olay.preventDefault();
    const adres = /** @type {HTMLAnchorElement} */ (bag).getAttribute('href') ?? '/admin/';
    onayliCalistir('Bu sayfadan ayrılırsanız kaydedilmemiş değişiklikler kaybolacak.', () => ayril(adres));
  });
  document.getElementById('cikis')?.addEventListener('click', () => {
    menuAyarla(false);
    onayliCalistir('Çıkış yaparsanız kaydedilmemiş değişiklikler kaybolacak.', cik);
  });

  window.addEventListener('beforeunload', (olay) => {
    if (ayrilmaOnaylandi || !kaydedilmemis.varMi()) return;
    olay.preventDefault();
    // Eski tarayıcılar için: boş olmayan returnValue uyarıyı açar.
    olay.returnValue = '';
  }, { signal });

  window.addEventListener('pageshow', (olay) => {
    if (/** @type {PageTransitionEvent} */ (olay).persisted && !tokenOku()) {
      icerigiTemizle();
      git(girisAdresi({ sonra: buSayfa() }));
    }
  }, { signal });

  // ----- Oturum süresi doldu -----
  const dolduListesi = el('ul', { sinif: 'admin-degisiklik-listesi' });
  const dolduPenceresi = /** @type {HTMLDialogElement} */ (
    el(
      'dialog',
      { sinif: 'pencere', id: 'oturum-doldu-penceresi', 'aria-labelledby': 'oturum-doldu-baslik', 'aria-describedby': 'oturum-doldu-metin' },
      el('h2', { sinif: 'pencere__baslik', id: 'oturum-doldu-baslik', metin: SURE_DOLDU_MESAJI }),
      el(
        'div',
        { sinif: 'pencere__govde yigin yigin--dar' },
        el('p', {
          sinif: 'pencere__metin',
          id: 'oturum-doldu-metin',
          metin: 'Giriş sayfasına yönlendirileceksiniz; kaydedilmemiş değişiklikler kaybolacak.',
        }),
        dolduListesi,
      ),
      el(
        'div',
        { sinif: 'pencere__eylemler' },
        el('button', {
          type: 'button',
          sinif: 'dugme dugme--ana',
          metin: 'Girişe git',
          'data-ilk-odak': true,
          onClick: () => {
            const sonra = buSayfa();
            pencereKapat(dolduPenceresi);
            oturumuKapat();
            icerigiTemizle();
            ayril(girisAdresi({ sonra, doldu: true }));
          },
        }),
      ),
    )
  );
  document.body.append(ayrilmaPenceresi, dolduPenceresi);

  const aboneligiBirak = oturumaAbone(() => {
    if (!oturumSuresiDolduMu() || pencereAcikMi(dolduPenceresi)) return;
    if (pencereAcikMi(ayrilmaPenceresi)) pencereKapat(ayrilmaPenceresi);
    const mesajlar = kaydedilmemis.mesajlar();
    dolduListesi.replaceChildren(...mesajlar.map((m) => el('li', { metin: m })));
    dolduListesi.hidden = mesajlar.length === 0;
    pencereAc(dolduPenceresi, { kapanabilir: () => false, odakGeri: false });
  });

  signal.addEventListener('abort', aboneligiBirak);

  return {
    kaydedilmemis,
    bildir: (metin) => {
      bildirimGoster({ metin, sure: 3000 });
    },
    git,
  };
}
