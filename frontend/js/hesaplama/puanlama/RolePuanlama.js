// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from '../hatalar.js';
import { PuanlamaYontemi } from './PuanlamaYontemi.js';

/**
 * Rol başına sabit puan (K-1…K-4 proje görevleri). Taban puan kullanılmaz.
 * Bursiyer rolünde `miktar` ay sayısıdır; `bursiyerMinAy`'dan az ise puan verilmez.
 */
export class RolePuanlama extends PuanlamaYontemi {
  /** @param {Object<string, any>} parametreler `roller` zorunlu: rol → puan */
  constructor(parametreler) {
    super(parametreler);
    if (!parametreler?.roller) {
      throw new Error('RolePuanlama için roller parametresi zorunlu');
    }
    this.roller = parametreler.roller;
    this.bursiyerMinAy = parametreler.bursiyerMinAy ?? 6;
  }

  /**
   * @param {import('../modeller/Faaliyet.js').Faaliyet} f
   * @param {any} ks
   * @returns {number}
   */
  hesapla(f, ks) {
    const rol = f.ozellik('rol');
    if (!Object.hasOwn(this.roller, rol)) {
      throw new FaaliyetHatasi(`Faaliyet ${f.id}: tanımsız rol '${rol}'`);
    }
    if (rol === 'bursiyer' && f.miktar < this.bursiyerMinAy) {
      return 0;
    }
    return this.roller[rol];
  }
}
