// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { GIRIS_ADRESI } from './duzen.js';
import { girisYap, oturumuKapat, SURE_DOLDU_MESAJI, tokenOku, tokenYalnizcaBellekte } from './oturum.js';

export const VARSAYILAN_ADRES = '/admin/';

/**
 * Girişten sonra dönülecek adres. Yalnızca aynı kökendeki yönetim sayfalarına dönülür; giriş sayfasının
 * kendisine, başka bir köke ya da `//`, `\` ile başlayan adreslere dönülmez.
 * @param {string | null} sonra
 * @returns {string}
 */
export function donusAdresi(sonra) {
  if (typeof sonra !== 'string' || !sonra.startsWith('/') || sonra.startsWith('//') || sonra.includes('\\')) {
    return VARSAYILAN_ADRES;
  }
  let adres;
  try {
    adres = new URL(sonra, window.location.origin);
  } catch {
    return VARSAYILAN_ADRES;
  }
  if (adres.origin !== window.location.origin) return VARSAYILAN_ADRES;
  if (!adres.pathname.startsWith('/admin/') || adres.pathname === GIRIS_ADRESI) return VARSAYILAN_ADRES;
  return adres.pathname + adres.search + adres.hash;
}

/**
 * Yönetim girişi: token varsa doğrudan dönüş adresine gider; başarılı girişte token saklanır ve dönüş adresine
 * gidilir. 401'de "E-posta veya şifre hatalı", diğer hatalarda sunucu iletisi gösterilir.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat({ git = (adres) => window.location.replace(adres) } = {}) {
  const parametreler = new URLSearchParams(window.location.search);
  const donus = donusAdresi(parametreler.get('sonra'));
  if (tokenOku()) {
    git(donus);
    return { donus };
  }

  const form = /** @type {HTMLFormElement} */ (document.getElementById('giris-formu'));
  const eposta = /** @type {HTMLInputElement} */ (document.getElementById('eposta'));
  const sifre = /** @type {HTMLInputElement} */ (document.getElementById('sifre'));
  const dugme = /** @type {HTMLButtonElement} */ (document.getElementById('giris-dugmesi'));
  const iletiAlani = /** @type {HTMLElement} */ (document.getElementById('giris-iletisi'));

  const bilgi = parametreler.get('oturum') === 'doldu' ? SURE_DOLDU_MESAJI : '';
  /** @param {string} hata */
  function iletiGoster(hata) {
    if (hata) iletiAlani.replaceChildren(uyariKutusu({ tur: 'hata', icerik: hata }));
    else if (bilgi) iletiAlani.replaceChildren(uyariKutusu({ tur: 'bilgi', icerik: bilgi, rol: 'status' }));
    else iletiAlani.replaceChildren();
    iletiAlani.hidden = !hata && !bilgi;
  }
  iletiGoster('');

  form.addEventListener('submit', async (olay) => {
    olay.preventDefault();
    if (dugme.disabled) return;
    iletiGoster('');
    dugme.disabled = true;
    try {
      await girisYap(eposta.value, sifre.value);
      if (tokenYalnizcaBellekte()) {
        // Çok sayfalı panelde bellek yedeği sayfa değişince kaybolur; oturum sürdürülemez.
        oturumuKapat();
        iletiGoster('Tarayıcı oturum deposuna (sessionStorage) yazılamıyor; yönetim paneli için gizli mod ya da site verisi engelini kaldırın.');
        dugme.disabled = false;
        return;
      }
      git(donus);
    } catch (err) {
      const e = /** @type {any} */ (err);
      iletiGoster(e?.durum === 401 ? 'E-posta veya şifre hatalı' : (e?.mesaj ?? 'Giriş yapılamadı.'));
      dugme.disabled = false;
    }
  });
  // Düğme HTML'de devre dışı gelir; dinleyici bağlanmadan form gönderilip şifre adrese yazılmasın.
  dugme.disabled = false;
  return { donus };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
