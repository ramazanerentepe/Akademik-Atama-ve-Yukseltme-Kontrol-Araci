// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { Filtre } from '../modeller/Filtre.js';
import { KategoriTavani } from '../tavan/KategoriTavani.js';
import { OransalTavan } from '../tavan/OransalTavan.js';
import { DonemselAdetTavani } from '../tavan/DonemselAdetTavani.js';
import { ToplamAdetTavani } from '../tavan/ToplamAdetTavani.js';
import { GrupAdetTavani } from '../tavan/GrupAdetTavani.js';
import { MukerrerEserKurali } from '../tavan/MukerrerEserKurali.js';
import { MukerrerAtifKurali } from '../tavan/MukerrerAtifKurali.js';

const TAVANLAR = {
  KATEGORI: KategoriTavani,
  ORANSAL: OransalTavan,
  DONEMSEL_ADET: DonemselAdetTavani,
  TOPLAM_ADET: ToplamAdetTavani,
  GRUP_ADET: GrupAdetTavani,
  MUKERRER_ESER: MukerrerEserKurali,
  MUKERRER_ATIF: MukerrerAtifKurali,
};

/**
 * Kural setindeki tavan kaydından tavan nesnesi kurar.
 * @param {{tip: string, kapsam?: Object, parametreler?: Object<string, any>, kadro?: string|null, aciklama?: string}} kayit
 * @returns {import('../tavan/Tavan.js').Tavan}
 */
export function tavanOlustur(kayit) {
  if (!Object.hasOwn(TAVANLAR, kayit.tip)) {
    throw new Error(`Bilinmeyen tavan tipi: ${kayit.tip}`);
  }
  const Sinif = TAVANLAR[/** @type {keyof typeof TAVANLAR} */ (kayit.tip)];
  return new Sinif({
    kapsam: new Filtre(kayit.kapsam ?? {}),
    aciklama: kayit.aciklama ?? '',
    kadro: kayit.kadro ?? null,
    ...kayit.parametreler,
  });
}
