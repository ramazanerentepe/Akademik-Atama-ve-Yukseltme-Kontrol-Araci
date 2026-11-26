// @ts-check
import jwt from 'jsonwebtoken';
import { HttpHatasi } from './hata.js';

const OTURUM_GECERSIZ = 'Oturum geçersiz, yeniden giriş yapın';

/**
 * Authorization: Bearer <token> başlığını doğrular ve req.admin'i atar.
 * @param {{ jwtGizli: string }} ayarlar
 * @returns {import('express').RequestHandler}
 */
export function adminKimlik(ayarlar) {
  return (req, res, next) => {
    const baslik = req.headers.authorization ?? '';
    const [sema, token, fazla] = baslik.split(' ');
    if (sema !== 'Bearer' || !token || fazla !== undefined) {
      return next(new HttpHatasi(401, OTURUM_GECERSIZ));
    }
    try {
      const yuk = /** @type {any} */ (jwt.verify(token, ayarlar.jwtGizli, { algorithms: ['HS256'] }));
      if (!Number.isInteger(yuk?.sub) || typeof yuk?.eposta !== 'string') {
        return next(new HttpHatasi(401, OTURUM_GECERSIZ));
      }
      /** @type {any} */ (req).admin = { id: yuk.sub, eposta: yuk.eposta };
      return next();
    } catch {
      return next(new HttpHatasi(401, OTURUM_GECERSIZ));
    }
  };
}
