// @ts-check

/** Geçersiz faaliyet verisi için fırlatılır. */
export class FaaliyetHatasi extends Error {
  /** @param {string} mesaj */
  constructor(mesaj) {
    super(mesaj);
    this.name = 'FaaliyetHatasi';
  }
}
