// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { adminIstek, adminOnbellek } from './oturum.js';

/**
 * @typedef {{ veri: any, yukleniyor: boolean, hata: any }} VeriDurumu
 */

/** Açık dinlemeler (sekmeye dönüş); testlerde sayfalar arası sızmasın diye topluca bırakılabilir. */
const dinlemeler = new Set();

/** Yalnızca testler için: tüm depoların sekmeye dönüş dinlemelerini bırakır. */
export function dinlemeleriBirak() {
  dinlemeler.forEach((birak) => birak());
  dinlemeler.clear();
}

/**
 * Bir admin GET ucunun verisini tutan küçük depo (önbellek anahtarı `admin-` önekli).
 * - `yukleniyor` yalnızca henüz veri yokken true olur; arka plan yenilemesi içeriği gizlemez.
 * - Sekmeye dönüşte (görünürlük / odak) arka planda yenilenir; yenileme başarısız olursa eldeki veri korunur,
 *   hata ayrıca bildirilir.
 * - `ayarla` yazma ucunun döndürdüğü güncel veriyi doğrudan yerleştirir.
 * @param {string} anahtar önbellek anahtarı (ör. 'admin-kural-seti')
 * @param {string} yol GET ucu
 */
export function veriDeposuOlustur(anahtar, yol) {
  /** @type {VeriDurumu} */
  let durum = { veri: adminOnbellek.al(anahtar) ?? null, yukleniyor: !adminOnbellek.varMi(anahtar), hata: null };
  /** @type {Set<(d: VeriDurumu) => void>} */
  const dinleyiciler = new Set();
  /** @type {Promise<void> | null} */
  let suren = null;

  /** @param {Partial<VeriDurumu>} degisiklik */
  function guncelle(degisiklik) {
    durum = { ...durum, ...degisiklik };
    dinleyiciler.forEach((d) => d(durum));
  }

  const depo = {
    get durum() {
      return durum;
    },
    /** Veriyi (yeniden) yükler; süren istek varsa onu bekler. */
    yukle() {
      if (!suren) {
        if (!durum.veri && durum.hata) guncelle({ yukleniyor: true, hata: null });
        suren = adminIstek(yol)
          .then((veri) => {
            adminOnbellek.yaz(anahtar, veri);
            const ayni = JSON.stringify(veri) === JSON.stringify(durum.veri);
            guncelle({ veri: ayni ? durum.veri : veri, yukleniyor: false, hata: null });
          })
          .catch((err) => guncelle({ yukleniyor: false, hata: err }))
          .finally(() => {
            suren = null;
          });
      }
      return suren;
    },
    /** @param {any} veri yazma yanıtındaki güncel veri */
    ayarla(veri) {
      adminOnbellek.yaz(anahtar, veri);
      guncelle({ veri, yukleniyor: false, hata: null });
    },
    /** Sekmeye dönüşte arka planda yeniler. @returns {() => void} dinlemeyi bırakır */
    dinle() {
      const gorunurluk = () => {
        if (document.visibilityState === 'visible' && durum.veri) depo.yukle();
      };
      const odak = () => {
        if (durum.veri) depo.yukle();
      };
      document.addEventListener('visibilitychange', gorunurluk);
      window.addEventListener('focus', odak);
      const birak = () => {
        document.removeEventListener('visibilitychange', gorunurluk);
        window.removeEventListener('focus', odak);
        dinlemeler.delete(birak);
      };
      dinlemeler.add(birak);
      return birak;
    },
    /** @param {(d: VeriDurumu) => void} dinleyici @returns {() => void} */
    abone(dinleyici) {
      dinleyiciler.add(dinleyici);
      return () => dinleyiciler.delete(dinleyici);
    },
  };
  return depo;
}

/** @typedef {ReturnType<typeof veriDeposuOlustur>} VeriDeposu */

/**
 * Katsayı yazma isteği: başarıda "Kaydedildi" bildirilir ve sunucunun döndürdüğü güncel yönetim kural seti
 * depoya yazılır (yanıt nesne değilse depo yeniden yüklenir). Hata `err.mesaj` (ve varsa `err.ayrinti`) taşır.
 * @param {VeriDeposu} depo
 * @param {(metin: string) => void} bildir
 */
export function guncelleyiciOlustur(depo, bildir) {
  /**
   * @param {string} yol
   * @param {unknown} govde
   * @param {string} [method]
   */
  return async function guncelle(yol, govde, method = 'PATCH') {
    const yanit = await adminIstek(yol, { method, govde });
    bildir('Kaydedildi');
    if (yanit && typeof yanit === 'object') depo.ayarla(yanit);
    else depo.yukle();
    return yanit;
  };
}
