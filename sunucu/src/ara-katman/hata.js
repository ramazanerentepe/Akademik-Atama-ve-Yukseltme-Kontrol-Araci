// @ts-check
import { ZodError } from 'zod';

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

/**
 * Express hata yakalayıcı: bilinen hataları çevirir, beklenmeyenlerde iç ayrıntıyı sızdırmaz.
 * @param {any} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
export function hataYakalayici(err, req, res, next) {
  if (err instanceof HttpHatasi) {
    return res.status(err.durum).json({ hata: err.message, ayrinti: err.ayrinti });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ hata: 'Geçersiz istek', ayrinti: err.issues });
  }
  const durum = err?.status ?? err?.statusCode;
  if (Number.isInteger(durum) && durum >= 400 && durum < 500) {
    const hata = durum === 413 ? 'İstek gövdesi çok büyük' : 'Geçersiz istek';
    return res.status(durum).json({ hata });
  }
  console.error(err);
  return res.status(500).json({ hata: 'Sunucu hatası' });
}
