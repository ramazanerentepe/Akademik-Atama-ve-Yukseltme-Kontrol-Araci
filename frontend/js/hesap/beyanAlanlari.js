
// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

import { beyanBilgisi } from './etiketler.js';

/**
 * Seçilen kadro ve alan için kullanıcıdan alınacak beyan alanlarını kural setinden çıkarır.
 * BEYAN koşulları (BIRINDEN_BIRI altındakiler dahil) ve `esikCarpaniBeyan` anahtarları taranır.
 * `temelAlan` boş olan koşul her alan için geçerlidir. Kodlar ilk görülen etiketle benzersizleştirilir.
 *
 * `etiket` kısa etikettir (sözlükte yoksa koşul açıklaması), `aciklama` tam koşul metnidir; `birim` ve `yardim` sözlükten gelir.
 * Tür `beklenen`'den çıkar: `min` varsa sayı, `esit` varsa onay; `alternatif.beyanKodu` ayrıca onay alanıdır.
 * @param {{ kosullar: any[] }} kuralSetiVeri
 * @param {string} kadro
 * @param {string} temelAlan
 * @returns {{ kod: string, etiket: string, aciklama: string, tip: 'sayi'|'onay', birim?: string, yardim?: string }[]}
 */
export function beyanAlanlari(kuralSetiVeri, kadro, temelAlan) {
  /** @type {Map<string, { kod: string, etiket: string, aciklama: string, tip: 'sayi'|'onay', birim?: string, yardim?: string }>} */
  const alanlar = new Map();
  /** @param {string} kod @param {string} aciklama @param {'sayi'|'onay'} tip @param {string} [yardim] sözlükteki yardım metnini geçersiz kılar */
  const ekle = (kod, aciklama, tip, yardim) => {
    if (alanlar.has(kod)) return;
    const bilgi = beyanBilgisi(kod);
    alanlar.set(kod, {
      kod,
      etiket: bilgi?.etiket ?? aciklama,
      aciklama,
      tip,
      ...(bilgi?.birim ? { birim: bilgi.birim } : {}),
      ...(yardim ?? bilgi?.yardim ? { yardim: yardim ?? bilgi?.yardim } : {}),
    });
  };

  for (const k of kuralSetiVeri.kosullar) {
    if (k.kadro !== kadro) continue;
    if (k.temelAlan !== null && k.temelAlan !== undefined && k.temelAlan !== temelAlan) continue;
    const p = k.parametreler ?? {};
    if (k.tip === 'BEYAN' && p.beyanKodu) {
      const beklenen = p.beklenen ?? {};
      const tip = beklenen.min !== undefined ? 'sayi' : 'onay';
      ekle(p.beyanKodu, k.aciklama, tip);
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
      );
    }
  }
  return [...alanlar.values()];
}
