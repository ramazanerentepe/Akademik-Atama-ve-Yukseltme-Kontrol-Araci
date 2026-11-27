// @ts-check
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { adminGuncelle } from '../prisma/adminGuncelle.js';

/** Bellekte tek tablo tutan sahte prisma. */
function sahtePrisma(/** @type {any[]} */ baslangic = []) {
  const satirlar = [...baslangic];
  const prisma = {
    admin: {
      findUnique: async (/** @type {any} */ { where }) => satirlar.find((a) => a.eposta === where.eposta) ?? null,
      create: async (/** @type {any} */ { data }) => {
        satirlar.push({ aktif: true, oturumSurumu: 0, ...data });
      },
      update: async (/** @type {any} */ { where, data }) => {
        const satir = satirlar.find((a) => a.eposta === where.eposta);
        const { oturumSurumu, ...diger } = data;
        Object.assign(satir, diger);
        if (oturumSurumu?.increment) satir.oturumSurumu += oturumSurumu.increment;
      },
    },
  };
  return { prisma, satirlar };
}

const GUCLU = 'guclu-sifre-2026';

afterEach(() => vi.restoreAllMocks());

describe('adminGuncelle', () => {
  test('hesap yoksa küçük harfli e-postayla oluşturur', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: '  Admin@Ornek.COM ', adminSifre: GUCLU })).toBe('olusturuldu');
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].eposta).toBe('admin@ornek.com');
    expect(await bcrypt.compare(GUCLU, satirlar[0].sifreHash)).toBe(true);
    expect(uyari).not.toHaveBeenCalled();
  });

  test('hesap varsa hiçbir şeye dokunmaz', async () => {
    const eski = { adSoyad: 'Ayşe', eposta: 'admin@ornek.com', sifreHash: await bcrypt.hash('eski', 4), aktif: false, oturumSurumu: 2 };
    const { prisma, satirlar } = sahtePrisma([{ ...eski }]);
    expect(await adminGuncelle(prisma, { adminEposta: 'ADMIN@ornek.com', adminSifre: GUCLU })).toBe('mevcut');
    expect(satirlar[0]).toEqual(eski);
  });

  test('sifirla ile var olan hesabın şifresini sıfırlar, etkinleştirir ve oturum sürümünü artırır', async () => {
    const eski = { adSoyad: 'Ayşe', eposta: 'admin@ornek.com', sifreHash: await bcrypt.hash('eski', 4), aktif: false, oturumSurumu: 2 };
    const { prisma, satirlar } = sahtePrisma([{ ...eski }]);
    expect(await adminGuncelle(prisma, { adminEposta: 'ADMIN@ornek.com', adminSifre: GUCLU, sifirla: true })).toBe('sifirlandi');
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].adSoyad).toBe('Ayşe');
    expect(satirlar[0].aktif).toBe(true);
    expect(satirlar[0].oturumSurumu).toBe(3);
    expect(await bcrypt.compare(GUCLU, satirlar[0].sifreHash)).toBe(true);
  });

  test('sifirla verilse de hesap yoksa oluşturur', async () => {
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: 'a@b.com', adminSifre: GUCLU, sifirla: true })).toBe('olusturuldu');
    expect(satirlar).toHaveLength(1);
  });

  test('kurala uymayan şifre yine kabul edilir ama uyarı verilir, şifre loglanmaz', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: 'a@b.com', adminSifre: 'kisa' })).toBe('olusturuldu');
    expect(satirlar).toHaveLength(1);
    expect(uyari).toHaveBeenCalledTimes(1);
    expect(uyari).toHaveBeenCalledWith(
      'ADMIN_SIFRE güvenlik kuralına uymuyor (en az 12 karakter, harf ve rakam); panelden değiştirin',
    );
    expect(JSON.stringify(uyari.mock.calls)).not.toContain('kisa');
  });

  test('değerlerden biri eksikse hiçbir şey yapmaz', async () => {
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: 'a@b.com' })).toBe('atlandi');
    expect(await adminGuncelle(prisma, { adminSifre: 'x' })).toBe('atlandi');
    expect(await adminGuncelle(prisma, {})).toBe('atlandi');
    expect(satirlar).toHaveLength(0);
  });
});
