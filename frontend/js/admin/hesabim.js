// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el } from '../yardimcilar.js';
import { formAlani } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { adminIstek, tokenGuncelle } from './oturum.js';
import { SIFRE_KURAL_METNI, sifreHatasi } from './sifreKurali.js';
import { veriDeposuOlustur } from './veriDeposu.js';
import { hataMetni } from './yardimcilar.js';

const MEVCUT_HATALI = 'Mevcut şifre hatalı';

/**
 * Hesabım: giriş yapmış adminin adı, e-postası ve şifre değiştirme formu. Şifre kuralı gönderimden önce
 * denetlenir; başarıda sunucunun verdiği yeni token hemen saklanır (eski token geçersizdir).
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const ben = veriDeposuOlustur('admin-ben', '/api/admin/ben');

  const hataAlani = /** @type {HTMLElement} */ (document.getElementById('sayfa-hatasi'));
  const bilgi = /** @type {HTMLElement} */ (document.getElementById('ben-bilgisi'));
  const adOgesi = /** @type {HTMLElement} */ (document.getElementById('ben-ad'));
  const epostaOgesi = /** @type {HTMLElement} */ (document.getElementById('ben-eposta'));
  const formYeri = /** @type {HTMLElement} */ (document.getElementById('sifre-formu-yeri'));

  // Parola yöneticileri şifre değişimini hesaba bağlayabilsin diye gizli kullanıcı adı alanı.
  const kullaniciAdi = /** @type {HTMLInputElement} */ (
    el('input', { type: 'text', name: 'username', autocomplete: 'username', readonly: true, hidden: true, value: '' })
  );
  const sunucuHatasiAlani = el('div', { hidden: true });
  const mevcut = formAlani({ etiket: 'Mevcut şifre', tur: 'password', otomatik: 'current-password', ad: 'mevcut-sifre' });
  const yeni = formAlani({
    etiket: 'Yeni şifre', tur: 'password', otomatik: 'new-password', ad: 'yeni-sifre', yardim: SIFRE_KURAL_METNI,
  });
  const tekrar = formAlani({ etiket: 'Yeni şifre (tekrar)', tur: 'password', otomatik: 'new-password', ad: 'yeni-sifre-tekrar' });
  const dugme = /** @type {HTMLButtonElement} */ (
    el('button', { type: 'submit', sinif: 'dugme dugme--ana', metin: 'Şifreyi değiştir' })
  );
  const form = /** @type {HTMLFormElement} */ (
    el(
      'form',
      { sinif: 'kart yigin', method: 'post', novalidate: true, 'aria-labelledby': 'sifre-baslik' },
      kullaniciAdi,
      el('h2', { sinif: 'baslik-3', id: 'sifre-baslik', metin: 'Şifre değiştir' }),
      sunucuHatasiAlani,
      mevcut.kap,
      yeni.kap,
      tekrar.kap,
      el('div', null, dugme),
    )
  );
  formYeri.replaceChildren(form);

  let denendi = false;
  let sunucuHatasi = '';

  function hatalar() {
    return {
      mevcut: mevcut.girdi.value ? '' : 'Mevcut şifreyi girin',
      yeni: sifreHatasi(yeni.girdi.value, ben.durum.veri?.eposta) ?? '',
      tekrar: tekrar.girdi.value !== yeni.girdi.value ? 'Şifreler eşleşmiyor' : '',
    };
  }

  function goster() {
    const h = hatalar();
    const sunucuMevcutHatasi = sunucuHatasi === MEVCUT_HATALI;
    mevcut.hataGoster(sunucuMevcutHatasi ? sunucuHatasi : denendi ? h.mevcut : '');
    yeni.hataGoster(denendi ? h.yeni : '');
    tekrar.hataGoster(denendi ? h.tekrar : '');
    const genel = sunucuHatasi && !sunucuMevcutHatasi ? sunucuHatasi : '';
    sunucuHatasiAlani.replaceChildren(...(genel ? [uyariKutusu({ tur: 'hata', icerik: genel })] : []));
    sunucuHatasiAlani.hidden = !genel;
    return h;
  }
  for (const a of [mevcut, yeni, tekrar]) a.girdi.addEventListener('input', goster);

  form.addEventListener('submit', async (olay) => {
    olay.preventDefault();
    if (dugme.disabled) return;
    denendi = true;
    sunucuHatasi = '';
    const h = goster();
    const ilkHatali = [[h.mevcut, mevcut], [h.yeni, yeni], [h.tekrar, tekrar]].find(([m]) => m);
    if (ilkHatali) {
      /** @type {any} */ (ilkHatali[1]).girdi.focus();
      return;
    }
    dugme.disabled = true;
    try {
      const yanit = await adminIstek('/api/admin/sifre', {
        method: 'POST',
        govde: { mevcutSifre: mevcut.girdi.value, yeniSifre: yeni.girdi.value },
      });
      // Sunucu eski token'ı geçersiz kıldı: yeni token hemen saklanmalı, yoksa oturum düşer.
      if (typeof yanit?.token === 'string' && yanit.token) tokenGuncelle(yanit.token);
      for (const a of [mevcut, yeni, tekrar]) a.girdi.value = '';
      denendi = false;
      goster();
      baglam.bildir('Şifre değiştirildi');
    } catch (err) {
      sunucuHatasi = hataMetni(err);
      goster();
      if (sunucuHatasi === MEVCUT_HATALI) mevcut.girdi.focus();
    } finally {
      dugme.disabled = false;
    }
  });

  ben.abone((durum) => {
    const veri = durum.veri;
    bilgi.hidden = !veri;
    adOgesi.textContent = veri?.adSoyad ?? '';
    adOgesi.hidden = !veri?.adSoyad;
    epostaOgesi.textContent = veri?.eposta ?? '';
    kullaniciAdi.value = veri?.eposta ?? '';
    const hata = durum.hata && !veri ? hataMetni(durum.hata, 'Bilgiler yüklenemedi.') : '';
    hataAlani.replaceChildren(...(hata ? [uyariKutusu({ tur: 'hata', icerik: hata })] : []));
    hataAlani.hidden = !hata;
    if (denendi) goster();
  });
  ben.dinle();
  const hazir = ben.yukle();
  return { ben, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
