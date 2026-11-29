// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import jwt from 'jsonwebtoken';
import { HttpHatasi } from '../utils/HttpHatasi.js';

const OTURUM_GECERSIZ = 'Oturum geçersiz, yeniden giriş yapın';

/**
 * Authorization: Bearer <token> başlığını doğrular ve req.admin'i atar.
 * Token geçerli olsa bile admin silinmiş, pasifleşmiş ya da oturum sürümü değişmişse reddedilir.
 * @param {{ jwtGizli: string }} ayarlar
 * @param {{ idIleBul: (id: number) => Promise<{ id: number, eposta: string, aktif: boolean, oturumSurumu?: number } | null> }} adminDeposu
 * @returns {import('express').RequestHandler}
 */
export function adminKimlik(ayarlar, adminDeposu) {
  return async (req, res, next) => {
    const baslik = req.headers.authorization ?? '';
    const [sema, token, fazla] = baslik.split(' ');
    if (sema !== 'Bearer' || !token || fazla !== undefined) {
      return next(new HttpHatasi(401, OTURUM_GECERSIZ));
    }
    /** @type {any} */
    let yuk;
    try {
      yuk = jwt.verify(token, ayarlar.jwtGizli, { algorithms: ['HS256'] });
    } catch {
      return next(new HttpHatasi(401, OTURUM_GECERSIZ));
    }
    if (!Number.isInteger(yuk?.sub) || typeof yuk?.eposta !== 'string' || !Number.isInteger(yuk?.sv)) {
      return next(new HttpHatasi(401, OTURUM_GECERSIZ));
    }
    try {
      const admin = await adminDeposu.idIleBul(yuk.sub);
      if (!admin || !admin.aktif || yuk.sv !== (admin.oturumSurumu ?? 0)) {
        return next(new HttpHatasi(401, OTURUM_GECERSIZ));
      }
      /** @type {any} */ (req).admin = { id: admin.id, eposta: admin.eposta };
      return next();
    } catch (hata) {
      return next(hata);
    }
  };
}
