// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe

/** Geçersiz faaliyet verisi için fırlatılır. */
export class FaaliyetHatasi extends Error {
  /** @param {string} mesaj */
  constructor(mesaj) {
    super(mesaj);
    this.name = 'FaaliyetHatasi';
  }
}
