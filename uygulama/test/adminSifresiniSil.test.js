// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import { adminSifresiniSil, ayarlariOku } from '../src/config/ayarlar.js';

const TEMEL = { JWT_GIZLI: 'x'.repeat(40), DB_KULLANICI: 'uygulama', DB_SIFRE: 'db-sifre' };

describe('adminSifresiniSil', () => {
  test('şifreyi ve sıfırlama bayrağını ortamdan, şifreyi ayarlardan siler; e-posta kalır', () => {
    const env = { ...TEMEL, ADMIN_EPOSTA: 'a@ornek.com', ADMIN_SIFRE: 'cok-gizli-sifre-1', ADMIN_SIFRE_SIFIRLA: '1' };
    const ayarlar = ayarlariOku(env);
    expect(ayarlar.admin.sifre).toBe('cok-gizli-sifre-1');
    adminSifresiniSil(ayarlar, env);
    expect('ADMIN_SIFRE' in env).toBe(false);
    expect('ADMIN_SIFRE_SIFIRLA' in env).toBe(false);
    expect(env.ADMIN_EPOSTA).toBe('a@ornek.com');
    expect(ayarlar.admin.sifre).toBeUndefined();
    expect(ayarlar.admin.eposta).toBe('a@ornek.com');
    expect(JSON.stringify(ayarlar)).not.toContain('cok-gizli-sifre-1');
  });

  test('varsayılan olarak process.env üzerinde çalışır', () => {
    process.env.ADMIN_SIFRE = 'gecici';
    process.env.ADMIN_SIFRE_SIFIRLA = '1';
    adminSifresiniSil(ayarlariOku({ ...TEMEL }));
    expect(process.env.ADMIN_SIFRE).toBeUndefined();
    expect(process.env.ADMIN_SIFRE_SIFIRLA).toBeUndefined();
  });
});
