// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from '../hatalar.js';
import { tavanOlustur } from '../fabrikalar/tavanFabrikasi.js';
import { yontemOlustur } from '../fabrikalar/yontemFabrikasi.js';
import { kosulOlustur } from '../fabrikalar/kosulFabrikasi.js';
import { BaslicaEserTanimi } from '../kosul/BaslicaEserTanimi.js';
import { FaaliyetTuru } from './FaaliyetTuru.js';

const KADRO_GRUPLARI = {
  DR_OGR_UYESI: 'DR_OGR',
  DR_OGR_YENIDEN: 'DR_OGR',
  DOCENT: 'DOC_PROF',
  PROFESOR: 'DOC_PROF',
};

/**
 * Sunucudan gelen kural seti JSON'unun nesne hali: faaliyet türleri ve Ek-1 çarpanları.
 * Tavanlar kurulurken nesneye çevrilir; koşullar `kosullar()` çağrısında kadro ve alana göre kurulur.
 */
export class KuralSeti {
  #faaliyetTurleri;
  #yazarCarpanlari;
  #hamKosullar;
  #hamBaslicaEserKurallari;

  /**
   * @param {{id: number, ad: string, versiyon: string, yururlukTarihi: Date,
   *   faaliyetTurleri: FaaliyetTuru[],
   *   yazarCarpanlari: Array<{yazarSayisiMin: number, yazarSayisiMax: number|null, ilkIsim: number|null, digerleri: number|null}>,
   *   tavanlar: Object[], kosullar: Object[], baslicaEserKurallari: Object[]}} alanlar
   */
  constructor(alanlar) {
    this.id = alanlar.id;
    this.ad = alanlar.ad;
    this.versiyon = alanlar.versiyon;
    this.yururlukTarihi = alanlar.yururlukTarihi;
    this.#faaliyetTurleri = new Map(alanlar.faaliyetTurleri.map((t) => [t.kod, t]));
    this.#yazarCarpanlari = alanlar.yazarCarpanlari;
    this.#hamKosullar = alanlar.kosullar;
    this.#hamBaslicaEserKurallari = alanlar.baslicaEserKurallari;
    /** @type {import('../tavan/Tavan.js').Tavan[]} */
    this.tavanlar = alanlar.tavanlar.map((k) => tavanOlustur(/** @type {any} */ (k)));
  }

  /**
   * @param {Object<string, any>} json
   * @returns {KuralSeti}
   */
  static jsondanOlustur(json) {
    const faaliyetTurleri = (json.faaliyetTurleri ?? []).map(
      (/** @type {any} */ t) =>
        new FaaliyetTuru({
          kod: t.kod,
          ad: t.ad,
          kategori: t.kategori,
          yontem: yontemOlustur(t.puanlamaYontemi, t.yontemParametreleri ?? {}),
          secenekler: t.secenekler ?? [],
        }),
    );
    return new KuralSeti({
      id: json.id,
      ad: json.ad,
      versiyon: json.versiyon,
      yururlukTarihi: new Date(json.yururlukTarihi),
      faaliyetTurleri,
      yazarCarpanlari: json.yazarCarpanlari ?? [],
      tavanlar: json.tavanlar ?? [],
      kosullar: json.kosullar ?? [],
      baslicaEserKurallari: json.baslicaEserKurallari ?? [],
    });
  }

  /**
   * @param {string} kod
   * @returns {FaaliyetTuru|null}
   */
  faaliyetTuru(kod) {
    return this.#faaliyetTurleri.get(kod) ?? null;
  }

  /**
   * Kadro ve alan için `referansToplam` koşulunun puan eşiği; yoksa null.
   * `temelAlan` boş olan kayıt tüm alanlara uyar.
   * @param {string} kadro
   * @param {string} alan
   * @returns {number|null}
   */
  toplamEsik(kadro, alan) {
    const kosul = /** @type {any[]} */ (this.#hamKosullar).find(
      (k) => k.referansToplam === true && k.kadro === kadro && (k.temelAlan == null || k.temelAlan === alan),
    );
    return kosul?.parametreler?.esik ?? null;
  }

  /**
   * Kadro ve alan için koşulları `sira`'ya göre kurar; her çağrıda yeni nesneler döner.
   * `temelAlan` boş olan kayıt tüm alanlara uyar; alt kayıtlar üst koşula `altlar` olarak eklenir.
   * @param {string} kadro
   * @param {string} alan
   * @returns {import('../kosul/Kosul.js').Kosul[]}
   */
  kosullar(kadro, alan) {
    const hamlar = /** @type {any[]} */ (this.#hamKosullar);
    const ustler = hamlar
      .filter((k) => k.kadro === kadro && (k.temelAlan == null || k.temelAlan === alan) && k.ustKosulId == null)
      .sort((a, b) => a.sira - b.sira);
    const grup = /** @type {Object<string, string>} */ (KADRO_GRUPLARI)[kadro];
    const secenekler = /** @type {any[]} */ (this.#hamBaslicaEserKurallari)
      .filter((r) => r.temelAlan === alan && r.kadroGrubu === grup)
      .sort((a, b) => a.secenekNo - b.secenekNo)
      .map((r) => ({ kodlar: r.faaliyetKodlari, gerekliAdet: r.gerekliAdet, sartlar: r.sartlar }));
    const baslicaTanimi = secenekler.length === 0
      ? undefined
      : new BaslicaEserTanimi({ temelAlan: alan, kadroGrubu: grup, secenekler });

    return ustler.map((k) => {
      if (k.tip === 'BASLICA_ESER' && baslicaTanimi === undefined) {
        throw new Error(`Başlıca eser tanımı bulunamadı: ${alan}/${grup}`);
      }
      const altlar = hamlar.filter((a) => a.ustKosulId === k.id).sort((a, b) => a.sira - b.sira);
      return kosulOlustur({ ...k, altlar }, { baslicaTanimi });
    });
  }

  /**
   * Ek-1 yazar çarpanı: yazar sayısını kapsayan satırdan, 1. sıra için ilkIsim, diğerleri için digerleri.
   * @param {number} n yazar sayısı
   * @param {number} sira yazar sırası (1 tabanlı)
   * @returns {number}
   */
  ek1Carpani(n, sira) {
    const satir = this.#yazarCarpanlari.find(
      (s) => s.yazarSayisiMin <= n && n <= (s.yazarSayisiMax ?? Infinity),
    );
    const carpan = satir ? (sira === 1 ? satir.ilkIsim : satir.digerleri) : null;
    if (carpan === null || carpan === undefined) {
      throw new FaaliyetHatasi(`Ek-1 çarpanı tanımsız: ${n} yazar, ${sira}. sıra`);
    }
    return carpan;
  }
}
