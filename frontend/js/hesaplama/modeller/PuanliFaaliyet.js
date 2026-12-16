// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';

/**
 * Puanı hesaplanmış faaliyet; tavan kırpmaları gerekçesiyle not edilir.
 */
export class PuanliFaaliyet {
  /**
   * @param {import('./Faaliyet.js').Faaliyet} faaliyet
   * @param {number} hamPuan
   */
  constructor(faaliyet, hamPuan) {
    this.faaliyet = faaliyet;
    this.hamPuan = yuvarla(hamPuan);
    this.puan = this.hamPuan;
    /** @type {string[]} */
    this.notlar = [];
    /** Değerlendirme dışı kalan faaliyet raporda 0 puanla görünür ama hiçbir koşulda (adet dahil) sayılmaz. */
    this.degerlendirmeDisi = false;
  }

  get id() {
    return this.faaliyet.id;
  }

  get kod() {
    return this.faaliyet.kod;
  }

  get kategori() {
    return this.faaliyet.kategori;
  }

  /**
   * Puanı yalnızca düşürür; yükseltme denemesi yok sayılır.
   * @param {number} yeniPuan
   * @param {string} neden
   */
  kirp(yeniPuan, neden) {
    const yeni = yuvarla(yeniPuan);
    if (yeni >= this.puan) return;
    this.puan = yeni;
    this.notlar.push(neden);
  }

  /**
   * Faaliyeti değerlendirme dışı bırakır: puanı 0 olur ve havuzda görünmez.
   * @param {string} neden
   */
  disla(neden) {
    this.puan = 0;
    this.degerlendirmeDisi = true;
    this.notlar.push(neden);
  }
}
