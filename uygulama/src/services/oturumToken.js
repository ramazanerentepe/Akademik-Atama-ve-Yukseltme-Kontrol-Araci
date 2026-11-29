// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import jwt from 'jsonwebtoken';

/**
 * Admin için oturum belirteci üretir; `sv` oturum sürümüdür ve değişince eski belirteçler düşer.
 * @param {{ jwtGizli: string, jwtSure: string }} ayarlar
 * @param {{ id: number, eposta: string, oturumSurumu: number }} admin
 * @returns {string}
 */
export function oturumTokeniUret(ayarlar, admin) {
  if (!Number.isInteger(admin.oturumSurumu)) throw new Error('oturumSurumu eksik');
  return jwt.sign({ sub: admin.id, eposta: admin.eposta, sv: admin.oturumSurumu }, ayarlar.jwtGizli, {
    algorithm: 'HS256',
    expiresIn: ayarlar.jwtSure,
  });
}
