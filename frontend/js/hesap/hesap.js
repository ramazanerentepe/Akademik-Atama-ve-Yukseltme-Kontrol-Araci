// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HesaplamaMotoru } from '../hesaplama/index.js';

/**
 * Kayıtlı duruma göre raporu hesaplar. Kadro ve temel alan seçilene kadar rapor yoktur;
 * motor hata fırlatırsa mesajı `hata` olarak döner.
 * @param {any|null} kuralSeti
 * @param {{ aday: any, faaliyetler: any[] }} durum
 * @returns {{ rapor: any|null, hata: string|null }}
 */
export function raporHesapla(kuralSeti, durum) {
  if (!kuralSeti || !durum.aday.kadro || !durum.aday.temelAlan) return { rapor: null, hata: null };
  try {
    const rapor = new HesaplamaMotoru(kuralSeti).calistir(durum.faaliyetler, durum.aday).toJSON();
    return { rapor, hata: null };
  } catch (err) {
    return { rapor: null, hata: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Taslak faaliyetin tek başına puanı (tavanlar uygulanmadan önce) ve formülü. Motor hata verirse
 * (ör. tanımsız seçenek, asgari miktar altı) ya da beklenmedik biçimde çökerse `hata` dolar.
 * @param {any} faaliyet
 * @param {any} kuralSeti
 * @returns {{ hamPuan: number|null, aciklama: string|null, hata?: string|null }}
 */
export function puanOnizle(faaliyet, kuralSeti) {
  try {
    return new HesaplamaMotoru(kuralSeti).onizle({ ...faaliyet, id: 'onizleme' });
  } catch (err) {
    // Motorun beklenmeyen hataları (ör. eksik rol tablosu) formu çökertmesin.
    return { hamPuan: null, aciklama: null, hata: err instanceof Error ? err.message : String(err) };
  }
}
