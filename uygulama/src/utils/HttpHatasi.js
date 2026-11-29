// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/** İstemciye durum koduyla dönen bilinen hata. */
export class HttpHatasi extends Error {
  /**
   * @param {number} durum HTTP durum kodu
   * @param {string} mesaj Kullanıcıya dönen Türkçe mesaj
   * @param {any} [ayrinti]
   */
  constructor(durum, mesaj, ayrinti) {
    super(mesaj);
    this.name = 'HttpHatasi';
    this.durum = durum;
    this.ayrinti = ayrinti;
  }
}
