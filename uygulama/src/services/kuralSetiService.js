// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { HttpHatasi } from '../utils/HttpHatasi.js';
import { kuralSetiJsonu } from './kuralSetiDonusturucu.js';
import { kuralSetiniDogrula, parametreleriBirlestir } from './kuralSetiDogrulayici.js';

/**
 * Ek-1 aralıkları 1'den başlamalı, çakışmamalı, boşluk içermemeli ve son aralık açık uçlu olmalıdır.
 * @param {{ yazarSayisiMin: number, yazarSayisiMax: number|null, ilkIsim: number, digerleri: number|null }[]} satirlar
 * @returns {typeof satirlar} yazar sayısına göre sıralı
 */
export function yazarAraliklariniDogrula(satirlar) {
  const sirali = [...satirlar].sort((a, b) => a.yazarSayisiMin - b.yazarSayisiMin);
  const hata = (/** @type {string} */ m) => new HttpHatasi(400, `Yazar çarpanı aralıkları geçersiz: ${m}`);
  let beklenen = 1;
  sirali.forEach((s, i) => {
    if (s.yazarSayisiMin !== beklenen) {
      throw hata(s.yazarSayisiMin < beklenen
        ? `${s.yazarSayisiMin} yazar birden çok satırda geçiyor`
        : `${beklenen} yazar için satır yok`);
    }
    const son = i === sirali.length - 1;
    if (s.yazarSayisiMax === null) {
      if (!son) throw hata('Açık uçlu satır en sonda olmalı');
    } else {
      if (s.yazarSayisiMax < s.yazarSayisiMin) throw hata('Üst sınır alt sınırdan küçük olamaz');
      if (son) throw hata('Son satır açık uçlu (üst sınırı boş) olmalı');
      beklenen = s.yazarSayisiMax + 1;
    }
    if (s.digerleri === null && (s.yazarSayisiMax === null || s.yazarSayisiMax > 1)) {
      throw hata('İki ve daha çok yazarlı satırlarda "digerleri" çarpanı gerekli');
    }
  });
  return sirali;
}

/**
 * @param {any[]} dizi
 * @param {number} id
 */
function satirBul(dizi, id) {
  const satir = dizi.find((s) => s.id === id);
  if (!satir) throw new HttpHatasi(404, 'Kayıt bulunamadı');
  return satir;
}

/**
 * Kural seti okuma ve katsayı düzenleme iş kuralları.
 * `onbellek` verilirse herkese açık kural seti Redis'ten sunulur; Redis hatası yalnızca loglanır
 * ve veritabanına düşülür. Admin görünümü (`yonetimJsonu`) önbelleği hiç kullanmaz.
 * @param {{
 *   depolar: any,
 *   dogrula?: (json: Object<string, any>) => void,
 *   onbellek?: ReturnType<typeof import('../repositories/kuralSetiOnbellegiRepository.js').kuralSetiOnbellegiRepository>,
 *   log?: (m: string) => void
 * }} bagimliliklar
 */
export function kuralSetiService({ depolar, dogrula = kuralSetiniDogrula, onbellek, log = console.error }) {
  const yonetimJsonu = async () => kuralSetiJsonu(await depolar.kuralSeti.satirlari(), { pasifleriDahilEt: true });

  /**
   * Yazmayı tek işlemde yapar: kilitle+oku → değişiklik → dokunma → doğrulama; hata olursa geri alınır.
   * Kural seti satırı işlemin başında FOR UPDATE ile kilitlenir; eşzamanlı iki yazar sıraya girer,
   * böylece birleştirilen JSON parametreleri (okuma-değiştirme-yazma) birbirini ezmez.
   * @param {(d: any, satirlar: any) => Promise<void>} degistir
   */
  async function yaz(degistir) {
    await depolar.islem(async (/** @type {any} */ d) => {
      await degistir(d.kuralSeti, await d.kuralSeti.satirlari({ kilitle: true }));
      await d.kuralSeti.dokun();
      dogrula(kuralSetiJsonu(await d.kuralSeti.satirlari(), { pasifleriDahilEt: true }));
    });
    // Önbellek yalnızca commit'ten sonra silinir; önce silinseydi eşzamanlı bir okuma eski veriyi geri yazabilirdi.
    await onbellegiSil();
    return yonetimJsonu();
  }

  async function onbellegiSil() {
    if (!onbellek) return;
    try {
      await onbellek.sil();
    } catch (hata) {
      log(`[onbellek] kural seti silinemedi (en çok TTL kadar eski kalabilir): ${/** @type {any} */ (hata)?.message ?? hata}`);
    }
  }

  const veritabanindanKur = async () => kuralSetiJsonu(await depolar.kuralSeti.satirlari());

  /**
   * Herkese açık kural seti ve nereden geldiği: HIT (Redis), MISS (veritabanından kurulup yazıldı),
   * KAPALI (önbellek yok ya da Redis hatası; veritabanından).
   * @returns {Promise<{ json: Object<string, any>, onbellek: 'HIT' | 'MISS' | 'KAPALI' }>}
   */
  async function herkeseAcikOnbellekli() {
    if (!onbellek) return { json: await veritabanindanKur(), onbellek: 'KAPALI' };
    try {
      const bulunan = await onbellek.oku();
      if (bulunan) return { json: bulunan, onbellek: 'HIT' };
    } catch (hata) {
      log(`[onbellek] kural seti okunamadı, veritabanına düşülüyor: ${/** @type {any} */ (hata)?.message ?? hata}`);
      return { json: await veritabanindanKur(), onbellek: 'KAPALI' };
    }
    const json = await veritabanindanKur();
    try {
      await onbellek.yaz(json);
    } catch (hata) {
      log(`[onbellek] kural seti yazılamadı: ${/** @type {any} */ (hata)?.message ?? hata}`);
      return { json, onbellek: 'KAPALI' };
    }
    return { json, onbellek: 'MISS' };
  }

  return {
    /** Herkese açık kural seti (pasif faaliyet türleri hariç); önbellek varsa ondan sunulur. */
    async herkeseAcik() {
      return (await herkeseAcikOnbellekli()).json;
    },

    herkeseAcikOnbellekli,

    /** Admin görünümü (pasifler dahil). */
    yonetimJsonu,

    /**
     * @param {number} id
     * @param {{ puan: number, etiket?: string }} govde
     */
    puanSecenegiGuncelle(id, govde) {
      return yaz((d) => d.puanSecenegiGuncelle(id, govde));
    },

    /**
     * @param {number} id
     * @param {{ yontemParametreleri?: Object<string, any>, aktif?: boolean, aciklama?: string|null }} govde
     */
    faaliyetTuruGuncelle(id, govde) {
      return yaz(async (d, satirlar) => {
        const tur = satirBul(satirlar.faaliyetTurleri, id);
        const degisiklik = { ...govde };
        if (govde.yontemParametreleri !== undefined) {
          degisiklik.yontemParametreleri = parametreleriBirlestir(tur.yontemParametreleri ?? {}, govde.yontemParametreleri);
        }
        await d.faaliyetTuruGuncelle(id, degisiklik);
      });
    },

    /** @param {Parameters<typeof yazarAraliklariniDogrula>[0]} satirlar */
    yazarCarpanlariniDegistir(satirlar) {
      const sirali = yazarAraliklariniDogrula(satirlar);
      return yaz((d) => d.yazarCarpanlariniDegistir(sirali));
    },

    /**
     * @param {number} id
     * @param {{ parametreler: Object<string, any> }} govde
     */
    tavanGuncelle(id, govde) {
      return yaz(async (d, satirlar) => {
        const tavan = satirBul(satirlar.tavanlar, id);
        await d.tavanGuncelle(id, { parametreler: parametreleriBirlestir(tavan.parametreler ?? {}, govde.parametreler) });
      });
    },

    /**
     * @param {number} id
     * @param {{ parametreler?: Object<string, any>, mesajSablonu?: string, aciklama?: string }} govde
     */
    kosulGuncelle(id, govde) {
      return yaz(async (d, satirlar) => {
        const kosul = satirBul(satirlar.kosullar, id);
        const degisiklik = { ...govde };
        if (govde.parametreler !== undefined) {
          degisiklik.parametreler = parametreleriBirlestir(kosul.parametreler ?? {}, govde.parametreler);
        }
        await d.kosulGuncelle(id, degisiklik);
      });
    },
  };
}
