// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from '../hatalar.js';
import { tarihCoz } from '../tarih.js';

/**
 * Adayın tek bir akademik faaliyeti (eser, atıf, ders vb.).
 */
export class Faaliyet {
  /**
   * @param {{id: string, kod: string, secenek: string|null, tarih: Date|null,
   *   yazarSayisi: number, yazarSirasi: number, miktar: number,
   *   baslicaEser: boolean, ozellikler: Object<string, any>, baslik?: string, eserKimligi?: string}} alanlar
   */
  constructor(alanlar) {
    this.id = alanlar.id;
    this.kod = alanlar.kod;
    /** Kullanıcının girdiği başlık; mükerrer eser karşılaştırmasında kullanılır. */
    this.baslik = alanlar.baslik ?? '';
    /** İsteğe bağlı eser kimliği (DOI, ISBN …); beyana dayanır, doğrulanmaz. */
    this.eserKimligi = alanlar.eserKimligi ?? '';
    this.secenek = alanlar.secenek;
    this.tarih = alanlar.tarih;
    this.yazarSayisi = alanlar.yazarSayisi;
    this.yazarSirasi = alanlar.yazarSirasi;
    this.miktar = alanlar.miktar;
    this.baslicaEser = alanlar.baslicaEser;
    this.ozellikler = alanlar.ozellikler;
  }

  /**
   * Düz nesneden doğrulayarak Faaliyet kurar. `tarih` girdisi `YYYY-MM-DD` metnidir
   * (UTC gece yarısı olarak çözülür); null, undefined ve '' tarihsiz sayılır. `baslik` ve `eserKimligi`
   * metin değilse boş metin olur (hesaplamayı bozmaz).
   * @param {Object<string, any>} veri
   * @returns {Faaliyet}
   */
  static olustur(veri) {
    const id = veri?.id;
    if (id === undefined || id === null || id === '') {
      throw new FaaliyetHatasi('Faaliyet id eksik');
    }
    if (typeof id !== 'string') {
      throw new FaaliyetHatasi('Faaliyet id metin olmalı');
    }
    if (typeof veri.kod !== 'string' || veri.kod === '') {
      throw new FaaliyetHatasi(`Faaliyet ${id}: kod eksik`);
    }
    const yazarSayisi = veri.yazarSayisi ?? 1;
    const yazarSirasi = veri.yazarSirasi ?? 1;
    const miktar = veri.miktar ?? 1;
    if (!Number.isInteger(yazarSayisi) || yazarSayisi < 1) {
      throw new FaaliyetHatasi(`Faaliyet ${id}: yazarSayisi en az 1 tam sayı olmalı`);
    }
    if (!Number.isInteger(yazarSirasi) || yazarSirasi < 1 || yazarSirasi > yazarSayisi) {
      throw new FaaliyetHatasi(`Faaliyet ${id}: yazarSirasi 1 ile yazarSayisi arasında olmalı`);
    }
    if (typeof miktar !== 'number' || !(miktar >= 0)) {
      throw new FaaliyetHatasi(`Faaliyet ${id}: miktar negatif olamaz`);
    }
    /** @type {Date|null} */
    let tarih;
    try {
      tarih = tarihCoz(veri.tarih, 'tarih');
    } catch {
      throw new FaaliyetHatasi(`Faaliyet ${id}: geçersiz tarih`);
    }
    return new Faaliyet({
      id,
      kod: veri.kod,
      secenek: veri.secenek ?? null,
      tarih,
      yazarSayisi,
      yazarSirasi,
      miktar,
      baslicaEser: veri.baslicaEser ?? false,
      ozellikler: veri.ozellikler ?? {},
      baslik: typeof veri.baslik === 'string' ? veri.baslik : '',
      eserKimligi: typeof veri.eserKimligi === 'string' ? veri.eserKimligi : '',
    });
  }

  /** Kodun `-` öncesi kısmı (A-1a → A). */
  get kategori() {
    return this.kod.split('-')[0];
  }

  /**
   * @param {string} ad
   * @returns {any}
   */
  ozellik(ad) {
    return this.ozellikler[ad];
  }

  /**
   * Faaliyet tarihi verilen tarihten sonra mı? Biri null ise false. Aynı gün varsayılan olarak sonra
   * sayılmaz; `ayniGunDahil` ise sayılır.
   * @param {Date|null} tarih
   * @param {{ayniGunDahil?: boolean}} [secenekler]
   * @returns {boolean}
   */
  sonrasindaMi(tarih, { ayniGunDahil = false } = {}) {
    if (this.tarih === null || tarih === null) return false;
    return ayniGunDahil ? this.tarih >= tarih : this.tarih > tarih;
  }
}
