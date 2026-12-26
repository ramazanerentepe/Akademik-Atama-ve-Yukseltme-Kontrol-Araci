// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { metinAlani } from '../../bilesenler/metinAlani.js';
import { secimAlani } from '../../bilesenler/secimAlani.js';
import { tarihAlani, tarihSinirlariniYenile } from '../../bilesenler/tarihAlani.js';
import { aciklamaKodu, beyanBilgisi } from '../../hesap/etiketler.js';
import { detayEksigiMetni } from '../../hesap/kosulNedenleri.js';
import { gecmisSiniri } from '../../hesap/tarihSinirlari.js';
import { arananDetaylar, detayEksikleri } from '../../hesaplama/beyanDetaylari.js';
import { el, yerlestir } from '../../yardimcilar.js';

/**
 * Kural setinde zorunlu ayrıntısı olmayan beyanda (ör. yabancı dilde eğitim veren bölüm) isteğe bağlı açıklama.
 * @param {string} kod beyan kodu
 * @param {Object<string, any>} beyanlar
 * @param {(kod: string, deger: any) => void} onDegis
 */
export function beyanAciklamasi(kod, beyanlar, onDegis) {
  const anahtar = aciklamaKodu(kod);
  return metinAlani({
    etiketMetni: 'Açıklamanız (isteğe bağlı)',
    yardim: 'Beyanınızı kısaca açıklayın; sonuç raporunda yazılır',
    deger: beyanlar[anahtar],
    cokSatir: true,
    onDegis: (deger) => onDegis(anahtar, deger || undefined),
  });
}

/**
 * Beyanın zorunlu ayrıntı alanları (ör. Madde 7 bilgileri, açıklama): kural setindeki `detaylar` sırasıyla. Koşullu ayrıntı (ör. bitiş
 * tarihi) yalnız gerektiğinde açılır; eksik ya da uygun olmayan ayrıntılar altta yazılır.
 * @param {import('../../hesaplama/beyanDetaylari.js').BeyanDetayi[]} detaylar
 * @param {Object<string, any>} beyanlar
 * @param {(kod: string, deger: any) => void} onDegis
 */
export function beyanDetayAlanlari(detaylar, beyanlar, onDegis) {
  const yerel = { ...beyanlar };
  const durum = el('ul', { sinif: 'kucuk beyan-detay__eksikler', role: 'status' });

  /** @param {string} kod @param {string} deger */
  function yaz(kod, deger) {
    yerel[kod] = deger || undefined;
    onDegis(kod, yerel[kod]);
    durumuYaz();
    for (const a of alanlar) tarihSinirlariniYenile(a.kap);
  }

  /** @param {import('../../hesaplama/beyanDetaylari.js').BeyanDetayi} detay */
  function alanKur({ kod, sonra }) {
    const bilgi = beyanBilgisi(kod);
    const ortak = { etiketMetni: bilgi?.etiket ?? kod, yardim: bilgi?.yardim, zorunlu: true, deger: yerel[kod], onDegis: (/** @type {string} */ d) => yaz(kod, d) };
    if (bilgi?.secenekler) {
      return secimAlani({ ...ortak, secenekler: Object.entries(bilgi.secenekler).map(([d, ad]) => el('option', { value: d, metin: ad })) });
    }
    if (bilgi?.tip === 'tarih') {
      return tarihAlani({ ...ortak, sinir: () => (sonra ? gecmisSiniri(yerel[sonra], beyanBilgisi(sonra)?.etiket) : gecmisSiniri()) });
    }
    return metinAlani({ ...ortak, cokSatir: bilgi?.tip === 'uzunMetin' });
  }
  const alanlar = detaylar.map((d) => ({ kod: d.kod, kap: alanKur(d) }));

  function durumuYaz() {
    const aranan = new Set(arananDetaylar(detaylar, yerel).map((d) => d.kod));
    for (const a of alanlar) a.kap.hidden = !aranan.has(a.kod);
    const bugun = new Date(new Date().toISOString().slice(0, 10));
    const eksikler = detayEksikleri(detaylar, yerel, bugun);
    yerlestir(durum, eksikler.map((e) => el('li', { metin: detayEksigiMetni(e) })));
    durum.hidden = eksikler.length === 0;
  }
  durumuYaz();
  return el('div', { sinif: 'yigin yigin--dar beyan-detay' }, el('div', { sinif: alanlar.length > 1 ? 'izgara izgara--2-md' : undefined }, alanlar.map((a) => a.kap)), durum);
}
