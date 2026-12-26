// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

import { beyanBilgisi } from './etiketler.js';

/**
 * @typedef {{ id: number, maddeNo: string, aciklama: string }} BeyanGrubu
 * @typedef {{
 *   kod: string, etiket: string, aciklama: string, tip: 'sayi'|'onay'|'dilSinavi', birim?: string, yardim?: string,
 *   secenek?: string, enAz?: number, grup?: BeyanGrubu,
 *   detaylar?: import('../hesaplama/beyanDetaylari.js').BeyanDetayi[],
 * }} BeyanAlani
 */

/**
 * Seçilen kadro ve alan için kullanıcıdan alınacak beyan alanlarını kural setinden çıkarır.
 * BEYAN koşulları (BIRINDEN_BIRI altındakiler dahil) ve `esikCarpaniBeyan` anahtarları taranır.
 * `temelAlan` boş olan koşul her alan için geçerlidir. Kodlar ilk görülen etiketle benzersizleştirilir.
 *
 * `etiket` kısa etikettir (sözlükte yoksa koşul açıklaması), `aciklama` tam koşul metnidir; `birim` ve `yardim` sözlükten gelir.
 * Tür `beklenen`'den çıkar: `min` varsa sayı (`enAz` eşiğiyle), `esit` varsa onay; `alternatif.beyanKodu` ayrıca
 * onay alanıdır. `dilSinavi` işaretli koşul (Madde 2.6) sınav türü, tarihi ve sonucuyla sorulur. Biri yeterli olan (BIRINDEN_BIRI) koşulun beyanları `grup` taşır; formda tek seçim olarak sorulur.
 * @param {{ kosullar: any[] }} kuralSetiVeri
 * @param {string} kadro
 * @param {string} temelAlan
 * @returns {BeyanAlani[]}
 */
export function beyanAlanlari(kuralSetiVeri, kadro, temelAlan) {
  /** @type {Map<string, BeyanAlani>} */
  const alanlar = new Map();
  /** @param {string} kod @param {string} aciklama @param {BeyanAlani['tip']} tip @param {string} [yardim] sözlükteki yardım metnini geçersiz kılar @param {Partial<BeyanAlani>} [ek] */
  const ekle = (kod, aciklama, tip, yardim, ek = {}) => {
    if (alanlar.has(kod)) return;
    const bilgi = beyanBilgisi(kod);
    alanlar.set(kod, {
      kod,
      etiket: bilgi?.etiket ?? aciklama,
      aciklama,
      tip,
      ...(bilgi?.birim ? { birim: bilgi.birim } : {}),
      ...(yardim ?? bilgi?.yardim ? { yardim: yardim ?? bilgi?.yardim } : {}),
      ...(bilgi?.secenek ? { secenek: bilgi.secenek } : {}),
      ...ek,
    });
  };

  const grupBul = (/** @type {any} */ k) => {
    const ust = k.ustKosulId == null ? undefined : kuralSetiVeri.kosullar.find((u) => u.id === k.ustKosulId);
    return ust?.tip === 'BIRINDEN_BIRI' ? { grup: { id: ust.id, maddeNo: ust.maddeNo, aciklama: ust.aciklama } } : {};
  };

  for (const k of kuralSetiVeri.kosullar) {
    if (k.kadro !== kadro) continue;
    if (k.temelAlan !== null && k.temelAlan !== undefined && k.temelAlan !== temelAlan) continue;
    const p = k.parametreler ?? {};
    if (k.tip === 'BEYAN' && p.beyanKodu) {
      const beklenen = p.beklenen ?? {};
      const tip = p.dilSinavi === true ? 'dilSinavi' : beklenen.min !== undefined ? 'sayi' : 'onay';
      ekle(p.beyanKodu, k.aciklama, tip, undefined, {
        ...(tip === 'sayi' ? { enAz: beklenen.min } : {}),
        ...(p.detaylar ? { detaylar: p.detaylar } : {}),
        ...grupBul(k),
      });
      if (beklenen.alternatif?.beyanKodu) {
        ekle(
          beklenen.alternatif.beyanKodu,
          `Tamamen yabancı dille eğitim yapılan bölümdeyim (en az ${beklenen.alternatif.min} puan aranır)`,
          'onay',
        );
      }
    }
    if (p.esikCarpaniBeyan) {
      // Eşik kural setinden okunur; sabit bir sayı yazılmaz.
      const esikMetni = Number.isFinite(p.esik) ? `en az ${p.esik} puan` : 'belirli bir puan';
      ekle(
        p.esikCarpaniBeyan,
        `Son atamadan bu yana geçen yıl sayısı (Madde 8: her yıllık atama süresi için ${esikMetni} aranır)`,
        'sayi',
        `Her yıllık atama süresi için ${Number.isFinite(p.esik) ? `${p.esik} puan` : 'belirli bir puan'} aranır`,
        p.detaylar ? { detaylar: p.detaylar } : {},
      );
    }
  }
  return [...alanlar.values()];
}

/**
 * Tekli seçim grubunda kayıtlı beyanlara göre seçili alan: önce koşulu sağlayan, yoksa beyan edilmiş ilk alan.
 * Sayı alanında `null`, "seçildi ama değeri girilmedi" demektir.
 * @param {BeyanAlani[]} alanlar
 * @param {Object<string, any>} beyanlar
 * @returns {BeyanAlani|undefined}
 */
export function seciliBeyan(alanlar, beyanlar) {
  const deger = (/** @type {BeyanAlani} */ a) => beyanlar[a.kod];
  return (
    alanlar.find((a) => (a.tip === 'onay' ? deger(a) === true : typeof deger(a) === 'number' && deger(a) >= (a.enAz ?? 0))) ??
    alanlar.find((a) => a.tip === 'sayi' && deger(a) !== undefined)
  );
}
