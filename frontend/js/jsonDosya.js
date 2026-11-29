// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { durumDogrula, SURUM_UYARISI } from './kayit.js';
import { bugunMetni } from './yardimcilar.js';

/** Başlangıçta yüklenen JSON'un sürüm uyarısı sihirbaz sayfasına bu sessionStorage anahtarıyla taşınır (bir kez okunur). */
export const UYARI_ANAHTARI = 'akademik-puan-uyari';

/**
 * Kaydı `akademik-puan-YYYY-AA-GG.json` adıyla indirir. Dosyadaki `kuralSetiGuncellenme` verilen sürümdür.
 * @param {any} durum
 * @param {string|null|undefined} kuralSetiGuncellenme
 */
export function jsonIndir(durum, kuralSetiGuncellenme) {
  const icerik = JSON.stringify({ ...durum, kuralSetiGuncellenme: kuralSetiGuncellenme ?? null }, null, 2);
  const url = URL.createObjectURL(new Blob([icerik], { type: 'application/json' }));
  const baglanti = document.createElement('a');
  baglanti.href = url;
  baglanti.download = `akademik-puan-${bugunMetni()}.json`;
  baglanti.hidden = true;
  document.body.appendChild(baglanti);
  try {
    baglanti.click();
  } finally {
    baglanti.remove();
    // İndirme başlamadan URL geçersiz olmasın diye bir sonraki turda serbest bırakılır.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * @param {Blob} dosya
 * @returns {Promise<string>}
 */
function dosyaMetni(dosya) {
  return new Promise((coz, red) => {
    const okuyucu = new FileReader();
    okuyucu.addEventListener('load', () => coz(String(okuyucu.result)));
    okuyucu.addEventListener('error', () => red(okuyucu.error));
    okuyucu.readAsText(dosya);
  });
}

/**
 * Dosyayı okuyup doğrular; geçersizse "Dosya okunamadı" hatası fırlatır.
 * @param {Blob} dosya
 * @returns {Promise<any>}
 */
export async function jsonOku(dosya) {
  let yeni;
  try {
    yeni = durumDogrula(JSON.parse(await dosyaMetni(dosya)));
  } catch {
    yeni = null;
  }
  if (!yeni) throw new Error('Dosya okunamadı');
  return yeni;
}

/**
 * Dosyayı kayda yükler. Güncel sürüm verilmişse ve dosyadakinden farklıysa sürüm uyarısı döner.
 * @param {{ gonder: (eylem: any) => void }} kayit
 * @param {Blob} dosya
 * @param {string|null} [guncelSurum]
 * @returns {Promise<{ uyari: string|null }>}
 */
export async function jsonYukle(kayit, dosya, guncelSurum) {
  const yeni = await jsonOku(dosya);
  kayit.gonder({ tur: 'YUKLE', durum: yeni });
  const uyari = guncelSurum !== undefined && yeni.kuralSetiGuncellenme !== guncelSurum ? SURUM_UYARISI : null;
  return { uyari };
}
