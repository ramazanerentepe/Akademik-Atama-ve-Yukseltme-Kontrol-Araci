// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiYaz } from './sayi.js';

/**
 * @typedef {{ kod: string, etiket: string, altSinir: number|null, puan: number }} DilDenkligi
 * @typedef {{ kod: string, ad: string, dil: string|null, giris: 'PUAN'|'DUZEY', ustPuan: number|null,
 *   gecerlilikYil: number, denklikler: DilDenkligi[] }} DilSinavi
 * @typedef {'GECERLI'|'SINAV_YOK'|'SONUC_YOK'|'SONUC_GECERSIZ'|'KARSILIK_YOK'|'TARIH_YOK'|'TARIH_ILERI'|'SURESI_DOLMUS'} DilDurumu
 */

/**
 * Beyandaki tarihi UTC gece yarısı olarak çözer; beyan serbest veri olduğundan bozuk değer fırlatmaz, null döner.
 * @param {unknown} deger
 * @returns {Date|null}
 */
function beyanTarihi(deger) {
  if (typeof deger !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(deger)) return null;
  const tarih = new Date(deger);
  return Number.isNaN(tarih.getTime()) ? null : tarih;
}

/**
 * Sınav sonucunun KPDS/ÜDS/YDS/e-YDS karşılığı. Merkezi sınavların (`dil` boş: KPDS, ÜDS, YDS, e-YDS, YÖKDİL) puanı doğrudan sayılır.
 * Puanlı sınavda puanı aşmayan en yüksek denklik satırı geçerlidir (ara değer hesaplanmaz).
 * @param {DilSinavi} sinav
 * @param {Object<string, any>} beyanlar
 * @returns {{ durum: DilDurumu, karsilik: number|null, sonuc: string|null }} `sonuc`: beyan edilen puan ya da düzeyin adı
 */
function karsilikBul(sinav, beyanlar) {
  if (sinav.giris === 'DUZEY') {
    const satir = sinav.denklikler.find((d) => d.kod === beyanlar.DIL_DUZEYI);
    return satir ? { durum: 'GECERLI', karsilik: satir.puan, sonuc: satir.etiket } : { durum: 'SONUC_YOK', karsilik: null, sonuc: null };
  }
  const puan = beyanlar.DIL_PUANI;
  if (typeof puan !== 'number' || !Number.isFinite(puan)) return { durum: 'SONUC_YOK', karsilik: null, sonuc: null };
  const sonuc = sayiYaz(puan);
  if (puan < 0 || (sinav.ustPuan !== null && puan > sinav.ustPuan)) return { durum: 'SONUC_GECERSIZ', karsilik: null, sonuc };
  if (sinav.dil === null) return { durum: 'GECERLI', karsilik: puan, sonuc };
  const uyanlar = sinav.denklikler.filter((d) => d.altSinir !== null && d.altSinir <= puan);
  if (uyanlar.length === 0) return { durum: 'KARSILIK_YOK', karsilik: null, sonuc };
  return { durum: 'GECERLI', karsilik: Math.max(...uyanlar.map((d) => d.puan)), sonuc };
}

/**
 * Yabancı dil sınavı beyanını (Madde 2.6) değerlendirir: denk puan ve başvuru tarihindeki geçerlilik.
 * Geçerlilik sınav tarihinden itibaren `gecerlilikYil` yıldır (son gün dahil). Uluslararası sınavda belgede
 * yazan geçerlilik tarihi (`DIL_GECERLILIK_SONU`) girildiyse o esas alınır.
 * `puan` koşulda sayılan değerdir; durum GECERLI değilse 0'dır.
 * @param {DilSinavi[]} sinavlar
 * @param {Object<string, any>} beyanlar DIL_SINAVI, DIL_SINAV_TARIHI, DIL_PUANI ya da DIL_DUZEYI, DIL_GECERLILIK_SONU
 * @param {Date} basvuruTarihi
 * @returns {{ durum: DilDurumu, sinav: string|null, sonuc: string|null, karsilik: number|null, puan: number, gecerlilikSonu: string|null, dogrudan: boolean }}
 *   `dogrudan`: puan denklik tablosu kullanılmadan sayıldı
 */
export function dilSinaviDegerlendir(sinavlar, beyanlar, basvuruTarihi) {
  const sinav = sinavlar.find((s) => s.kod === beyanlar.DIL_SINAVI);
  if (!sinav) return { durum: 'SINAV_YOK', sinav: null, sonuc: null, karsilik: null, puan: 0, gecerlilikSonu: null, dogrudan: false };

  const sinavTarihi = beyanTarihi(beyanlar.DIL_SINAV_TARIHI);
  let son = sinav.dil === null ? null : beyanTarihi(beyanlar.DIL_GECERLILIK_SONU);
  if (son === null && sinavTarihi !== null) {
    son = new Date(sinavTarihi);
    son.setUTCFullYear(son.getUTCFullYear() + sinav.gecerlilikYil);
  }

  const { karsilik, sonuc, ...bulunan } = karsilikBul(sinav, beyanlar);
  let { durum } = bulunan;
  if (durum === 'GECERLI') {
    if (son === null) durum = 'TARIH_YOK';
    else if (sinavTarihi !== null && sinavTarihi > basvuruTarihi) durum = 'TARIH_ILERI';
    else if (basvuruTarihi > son) durum = 'SURESI_DOLMUS';
  }
  return {
    durum,
    sinav: sinav.ad,
    sonuc,
    karsilik,
    puan: durum === 'GECERLI' && karsilik !== null ? karsilik : 0,
    gecerlilikSonu: son === null ? null : son.toISOString().slice(0, 10),
    dogrudan: sinav.dil === null,
  };
}
