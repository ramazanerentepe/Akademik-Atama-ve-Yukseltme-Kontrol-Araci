// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { adminBaslat } from '../src/services/adminBaslatmaService.js';
import { bellekDepolar } from './yardimcilar/bellekDepolar.js';

const GUCLU = 'guclu-sifre-2026';

/** @param {any[]} [baslangic] */
const kur = (baslangic = []) => bellekDepolar({ adminler: baslangic });

afterEach(() => vi.restoreAllMocks());

describe('adminBaslat', () => {
  test('hesap yoksa küçük harfli e-postayla oluşturur', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const depolar = kur();
    expect(await adminBaslat(depolar, { eposta: '  Admin@Ornek.COM ', sifre: GUCLU })).toBe('olusturuldu');
    expect(await depolar.admin.listele()).toHaveLength(1);
    const admin = await depolar.admin.epostaIleBul('admin@ornek.com');
    expect(admin).not.toBeNull();
    expect(await bcrypt.compare(GUCLU, /** @type {any} */ (admin).sifreHash)).toBe(true);
    expect(uyari).not.toHaveBeenCalled();
  });

  test('hesap varsa hiçbir şeye dokunmaz', async () => {
    const eski = { id: 1, adSoyad: 'Ayşe', eposta: 'admin@ornek.com', sifreHash: await bcrypt.hash('eski', 4), aktif: false, oturumSurumu: 2 };
    const depolar = kur([{ ...eski }]);
    expect(await adminBaslat(depolar, { eposta: 'ADMIN@ornek.com', sifre: GUCLU })).toBe('mevcut');
    expect(await depolar.admin.epostaIleBul('admin@ornek.com')).toEqual(eski);
  });

  test('sifirla ile var olan hesabın şifresini sıfırlar, etkinleştirir ve oturum sürümünü artırır', async () => {
    const eski = { id: 1, adSoyad: 'Ayşe', eposta: 'admin@ornek.com', sifreHash: await bcrypt.hash('eski', 4), aktif: false, oturumSurumu: 2 };
    const depolar = kur([{ ...eski }]);
    expect(await adminBaslat(depolar, { eposta: 'ADMIN@ornek.com', sifre: GUCLU, sifirla: true })).toBe('sifirlandi');
    expect(await depolar.admin.listele()).toHaveLength(1);
    const admin = /** @type {any} */ (await depolar.admin.epostaIleBul('admin@ornek.com'));
    expect(admin.adSoyad).toBe('Ayşe');
    expect(admin.aktif).toBe(true);
    expect(admin.oturumSurumu).toBe(3);
    expect(await bcrypt.compare(GUCLU, admin.sifreHash)).toBe(true);
  });

  test('sifirla verilse de hesap yoksa oluşturur', async () => {
    const depolar = kur();
    expect(await adminBaslat(depolar, { eposta: 'a@b.com', sifre: GUCLU, sifirla: true })).toBe('olusturuldu');
    expect(await depolar.admin.listele()).toHaveLength(1);
  });

  test('kurala uymayan şifre yine kabul edilir ama uyarı verilir, şifre loglanmaz', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const depolar = kur();
    expect(await adminBaslat(depolar, { eposta: 'a@b.com', sifre: 'kisa' })).toBe('olusturuldu');
    expect(await depolar.admin.listele()).toHaveLength(1);
    expect(uyari).toHaveBeenCalledTimes(1);
    expect(uyari).toHaveBeenCalledWith(
      'ADMIN_SIFRE güvenlik kuralına uymuyor (en az 12 karakter, harf ve rakam); panelden değiştirin',
    );
    expect(JSON.stringify(uyari.mock.calls)).not.toContain('kisa');
  });

  test('değerlerden biri eksikse hiçbir şey yapmaz', async () => {
    const depolar = kur();
    expect(await adminBaslat(depolar, { eposta: 'a@b.com' })).toBe('atlandi');
    expect(await adminBaslat(depolar, { sifre: 'x' })).toBe('atlandi');
    expect(await adminBaslat(depolar, {})).toBe('atlandi');
    expect(await depolar.admin.listele()).toHaveLength(0);
  });
});
