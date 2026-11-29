// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { KuralSeti } from './hesaplama/index.js';

/**
 * @typedef {Error & { durum: number, mesaj: string, ayrinti?: unknown }} ApiHatasi
 */

/**
 * @param {number} durum
 * @param {string} mesaj
 * @param {unknown} [ayrinti]
 * @returns {ApiHatasi}
 */
export function hataOlustur(durum, mesaj, ayrinti) {
  const err = /** @type {ApiHatasi} */ (new Error(mesaj));
  err.durum = durum;
  err.mesaj = mesaj;
  if (ayrinti !== undefined) err.ayrinti = ayrinti;
  return err;
}

/**
 * Sunucuya JSON isteği atar. 2xx dışındaki yanıtlarda `durum` ve `mesaj` taşıyan Error fırlatır.
 * Sunucu gerekçeyle birlikte `ayrinti` döndürdüyse hataya o da eklenir. Ağ hatasında `durum` 0'dır.
 * @param {string} yol
 * @param {{ method?: string, govde?: unknown, token?: string }} [secenekler]
 * @returns {Promise<any>}
 */
export async function apiIstek(yol, { method = 'GET', govde, token } = {}) {
  /** @type {Record<string, string>} */
  const basliklar = {};
  if (govde !== undefined) basliklar['Content-Type'] = 'application/json';
  if (token) basliklar.Authorization = `Bearer ${token}`;

  let yanit;
  try {
    yanit = await fetch(yol, {
      method,
      headers: basliklar,
      body: govde !== undefined ? JSON.stringify(govde) : undefined,
    });
  } catch {
    throw hataOlustur(0, 'Sunucuya ulaşılamadı.');
  }

  const metin = await yanit.text();
  let veri = null;
  if (metin) {
    try {
      veri = JSON.parse(metin);
    } catch {
      veri = null;
    }
  }

  if (!yanit.ok) {
    throw hataOlustur(yanit.status, veri?.hata ?? `İstek başarısız (${yanit.status}).`, veri?.ayrinti);
  }
  if (veri === null && method === 'GET') {
    throw hataOlustur(yanit.status, 'Geçersiz yanıt');
  }
  return veri;
}

export const BES_DAKIKA = 5 * 60 * 1000;

/**
 * @typedef {{ veri: any|null, kuralSeti: any|null, yukleniyor: boolean, hata: ApiHatasi|null }} KuralSetiDurumu
 */

/**
 * Herkese açık kural setini yükleyen ve hesaplama motorunun KuralSeti nesnesine çeviren depo.
 * - İlk yüklemede başarısız istek `tekrar` kez yeniden denenir.
 * - Veri `tazelikSuresi`nden eskiyse sekmeye dönüşte (görünürlük / odak) arka planda yenilenir;
 *   arka plan yenilemesi başarısız olursa eldeki veri korunur.
 * - Yanıt öncekiyle aynıysa aboneler uyarılmaz (aynı KuralSeti nesnesi paylaşılır).
 * @param {{ yol?: string, tekrar?: number, tekrarBekleme?: number, tazelikSuresi?: number, simdi?: () => number }} [secenekler]
 */
export function kuralSetiDeposuOlustur({
  yol = '/api/kural-seti',
  tekrar = 1,
  tekrarBekleme = 1000,
  tazelikSuresi = BES_DAKIKA,
  simdi = () => Date.now(),
} = {}) {
  /** @type {KuralSetiDurumu} */
  let durum = { veri: null, kuralSeti: null, yukleniyor: true, hata: null };
  let sonMetin = '';
  let sonYukleme = 0;
  let ilkHataYenilendi = false;
  /** @type {Promise<void> | null} */
  let surenIstek = null;
  /** @type {Set<(d: KuralSetiDurumu) => void>} */
  const dinleyiciler = new Set();

  /** @param {Partial<KuralSetiDurumu>} degisiklik */
  function ayarla(degisiklik) {
    durum = { ...durum, ...degisiklik };
    dinleyiciler.forEach((d) => d(durum));
  }

  async function getir() {
    let sonHata;
    for (let deneme = 0; deneme <= tekrar; deneme += 1) {
      if (deneme > 0) await new Promise((coz) => setTimeout(coz, tekrarBekleme));
      try {
        return await apiIstek(yol);
      } catch (err) {
        sonHata = err;
      }
    }
    throw sonHata;
  }

  async function calistir() {
    try {
      const veri = await getir();
      const metin = JSON.stringify(veri);
      sonYukleme = simdi();
      if (metin === sonMetin && durum.kuralSeti) {
        if (durum.hata || durum.yukleniyor) ayarla({ hata: null, yukleniyor: false });
        return;
      }
      let kuralSeti;
      try {
        kuralSeti = KuralSeti.jsondanOlustur(veri);
      } catch (err) {
        throw hataOlustur(0, err instanceof Error ? err.message : 'Kural seti geçersiz.');
      }
      sonMetin = metin;
      ayarla({ veri, kuralSeti, yukleniyor: false, hata: null });
    } catch (err) {
      ayarla({ yukleniyor: false, hata: /** @type {ApiHatasi} */ (err) });
    }
  }

  const depo = {
    get durum() {
      return durum;
    },
    /** Kural setini (yeniden) yükler; süren bir istek varsa onu bekler. */
    yukle() {
      if (!surenIstek) {
        if (!durum.veri && !durum.yukleniyor) ayarla({ yukleniyor: true, hata: null });
        surenIstek = calistir().finally(() => {
          surenIstek = null;
        });
      }
      return surenIstek;
    },
    /**
     * Veri tazelik süresinden eskiyse yeniden yükler. İlk yükleme hata verdiyse (veri hiç gelmediyse)
     * sekme görünür olunca ya da odak gelince bir kez daha denenir.
     */
    tazeleGerekirse() {
      if (surenIstek) return surenIstek;
      if (!durum.veri) {
        if (!durum.hata || ilkHataYenilendi) return Promise.resolve();
        ilkHataYenilendi = true;
        return depo.yukle();
      }
      if (simdi() - sonYukleme >= tazelikSuresi) return depo.yukle();
      return Promise.resolve();
    },
    /** Sekmeye dönüşte tazelemeyi başlatır. */
    dinle() {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') depo.tazeleGerekirse();
      });
      window.addEventListener('focus', () => depo.tazeleGerekirse());
    },
    /** @param {(d: KuralSetiDurumu) => void} dinleyici @returns {() => void} */
    abone(dinleyici) {
      dinleyiciler.add(dinleyici);
      return () => dinleyiciler.delete(dinleyici);
    },
  };
  return depo;
}
