// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { eksikNedenleri, tarihAnaliziSatirlari } from '../hesap/kosulNedenleri.js';
import { el, sayiMetni } from '../yardimcilar.js';

/**
 * Onay tipi (evet/hayır) koşul mu? Rapor tür alanı taşımadığından sonuçtan çıkarılır:
 * boolean (ya da girilmemiş) beyana eşitlik koşulu ya da alt sonuçlardan birinin yettiği koşul; gerekli 1'dir.
 * Sayısal beyanlar (ör. dil puanı) çubukla gösterilir.
 * @param {{ gerekli: number, detay?: any, altSonuclar?: any[] }} sonuc
 */
export function onayTipiMi(sonuc) {
  if (Number(sonuc.gerekli) !== 1) return false;
  const detay = sonuc.detay ?? {};
  if (detay.beyanKodu && (typeof detay.deger === 'boolean' || detay.deger === undefined)) return true;
  return (sonuc.altSonuclar?.length ?? 0) > 0;
}

/**
 * `mevcut / gerekli` oranının yüzdesi (0–100). Gerekli sıfır ya da geçersizse yalnız `saglandi` ise 100 olur
 * (verilmezse sağlanmış sayılır).
 * @param {unknown} mevcut
 * @param {unknown} gerekli
 * @param {boolean} [saglandi]
 */
export function ilerlemeYuzdesi(mevcut, gerekli, saglandi = true) {
  const m = Number(mevcut);
  const g = Number(gerekli);
  if (!(g > 0)) return saglandi ? 100 : 0;
  return Math.max(0, Math.min(100, (m / g) * 100));
}

/**
 * Koşul başlığı: madde no çipi, 2 satırla kırpılan açıklama (odakta tamamı) ve ✓/✗ işareti.
 * Durum yalnız renkle değil, işaret ve ekran okuyucu metniyle de verilir.
 * @param {any} sonuc
 */
export function kosulBasligi(sonuc) {
  const tur = sonuc.saglandi ? 'basari' : 'uyari';
  return el(
    'div',
    { sinif: 'kosul-basligi' },
    el('span', { sinif: `cip cip--cerceveli cip--${tur}`, metin: `Madde ${sonuc.maddeNo}` }),
    el('p', { sinif: 'kirpik kosul-basligi__metin', tabindex: 0, title: sonuc.aciklama, metin: sonuc.aciklama }),
    el(
      'span',
      { sinif: `durum-isareti durum-isareti--${tur}` },
      el('span', { 'aria-hidden': 'true', metin: sonuc.saglandi ? '✓' : '✗' }),
      el('span', { sinif: 'gorunmez', metin: sonuc.saglandi ? 'Sağlandı' : 'Sağlanmadı' }),
    ),
  );
}

/**
 * Onay tipi koşulda ✓/✗ çipi, diğerlerinde ilerleme çubuğu ve `mevcut / gerekli`.
 * @param {any} sonuc
 */
export function kosulDurumu(sonuc) {
  const tur = sonuc.saglandi ? 'basari' : 'uyari';
  if (onayTipiMi(sonuc)) {
    return el('span', {
      sinif: `cip cip--${tur} onay-cipi`,
      metin: sonuc.saglandi ? '✓ Beyan sağlandı' : '✗ Beyan sağlanmadı',
    });
  }
  const yuzde = ilerlemeYuzdesi(sonuc.mevcut, sonuc.gerekli, sonuc.saglandi);
  return el(
    'div',
    { sinif: 'kosul-cubugu' },
    el('progress', {
      sinif: `ilerleme ilerleme--${tur}`,
      max: 100,
      value: String(Math.round(yuzde * 100) / 100),
      'aria-label': `Madde ${sonuc.maddeNo} ilerlemesi`,
    }),
    el('span', { sinif: 'ufak soluk sag sayi', metin: `${sayiMetni(sonuc.mevcut)} / ${sayiMetni(sonuc.gerekli)}` }),
  );
}

/**
 * Canlı özetteki tek koşul satırı. Sağlanmayan koşulda nedenler de yazılır; aday neyi düzelteceğini burada görür.
 * @param {any} sonuc
 * @param {(id: string) => string} [ad] faaliyet kimliğinden okunur ad
 */
export function kosulIlerleme(sonuc, ad = (id) => id) {
  const nedenler = eksikNedenleri(sonuc);
  if (!sonuc.saglandi) {
    if (sonuc.detay?.tarihAnalizi?.eserler.length > 0) nedenler.push(...tarihAnaliziSatirlari(sonuc.detay.tarihAnalizi, ad));
    nedenler.push(...(sonuc.detay?.uymayanlar ?? []).map((/** @type {any} */ u) => `${ad(u.id)}: ${u.nedenler.join(', ')}`));
  }
  return el('div', { sinif: 'kosul-ilerleme', veri: { durum: sonuc.saglandi ? 'saglandi' : 'eksik', hedef: `kosul-${sonuc.maddeNo}` } }, kosulBasligi(sonuc), kosulDurumu(sonuc),
    nedenler.length > 0 && el('ul', { sinif: 'ufak kosul-nedenleri' }, nedenler.map((n) => el('li', { metin: n }))));
}
