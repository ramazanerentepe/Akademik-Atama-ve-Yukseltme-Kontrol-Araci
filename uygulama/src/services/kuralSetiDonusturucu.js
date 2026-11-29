// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/** @param {any} x */
const sayi = (x) => (x === null || x === undefined ? null : Number(x));

/** @param {Date|string} t */
const gun = (t) => (t instanceof Date ? t.toISOString() : String(t)).slice(0, 10);

/** @param {Date|string} t */
const anIso = (t) => (t instanceof Date ? t : new Date(t)).toISOString();

/**
 * @template T
 * @param {T[]} dizi
 * @param {(satir: T) => number} [birinci] birincil sıralama anahtarı
 * @returns {T[]}
 */
function sirala(dizi, birinci = (/** @type {any} */ s) => s.sira ?? 0) {
  return [...dizi].sort((/** @type {any} */ a, /** @type {any} */ b) => birinci(a) - birinci(b) || a.id - b.id);
}

/**
 * Depo satırlarını sunucu → istemci JSON sözleşmesine çevirir.
 * Decimal alanlar (sayı ya da Prisma Decimal) Number olur, null korunur.
 * @param {any} satirlar kuralSetiSatirlari() çıktısı
 * @param {{ pasifleriDahilEt?: boolean }} [secenekler]
 * @returns {Object<string, any>}
 */
export function kuralSetiJsonu(satirlar, { pasifleriDahilEt = false } = {}) {
  const ks = satirlar.kuralSeti;
  return {
    id: ks.id,
    ad: ks.ad,
    versiyon: ks.versiyon,
    yururlukTarihi: gun(ks.yururlukTarihi),
    guncellenmeTarihi: anIso(ks.guncellenmeTarihi),
    kategoriler: sirala(satirlar.kategoriler).map((k) => ({ kod: k.kod, ad: k.ad, sira: k.sira })),
    faaliyetTurleri: sirala(satirlar.faaliyetTurleri)
      .filter((t) => pasifleriDahilEt || t.aktif)
      .map((t) => ({
        id: t.id,
        kod: t.kod,
        ad: t.ad,
        kategori: t.kategoriKod,
        puanlamaYontemi: t.puanlamaYontemi,
        yontemParametreleri: t.yontemParametreleri,
        aciklama: t.aciklama ?? null,
        aktif: t.aktif,
        sira: t.sira,
        secenekler: sirala(t.secenekler ?? []).map((s) => ({
          id: s.id,
          secenekKodu: s.secenekKodu,
          etiket: s.etiket,
          puan: Number(s.puan),
        })),
      })),
    yazarCarpanlari: sirala(satirlar.yazarCarpanlari, (c) => c.yazarSayisiMin).map((c) => ({
      id: c.id,
      yazarSayisiMin: c.yazarSayisiMin,
      yazarSayisiMax: c.yazarSayisiMax ?? null,
      ilkIsim: Number(c.ilkIsim),
      digerleri: sayi(c.digerleri),
    })),
    tavanlar: sirala(satirlar.tavanlar, () => 0).map((t) => ({
      id: t.id,
      tip: t.tip,
      kapsam: t.kapsam,
      parametreler: t.parametreler,
      kadro: t.kadro ?? null,
      aciklama: t.aciklama,
    })),
    kosullar: sirala(satirlar.kosullar).map((k) => ({
      id: k.id,
      kadro: k.kadro,
      temelAlan: k.temelAlan ?? null,
      ustKosulId: k.ustKosulId ?? null,
      maddeNo: k.maddeNo,
      sira: k.sira,
      tip: k.tip,
      aciklama: k.aciklama,
      parametreler: k.parametreler,
      tuketir: k.tuketir,
      referansToplam: k.referansToplam,
      mesajSablonu: k.mesajSablonu ?? null,
    })),
    baslicaEserKurallari: sirala(satirlar.baslicaEserKurallari, () => 0).map((r) => ({
      id: r.id,
      temelAlan: r.temelAlan,
      kadroGrubu: r.kadroGrubu,
      secenekNo: r.secenekNo,
      faaliyetKodlari: r.faaliyetKodlari,
      gerekliAdet: r.gerekliAdet ?? null,
      sartlar: r.sartlar,
      aciklama: r.aciklama,
    })),
  };
}
