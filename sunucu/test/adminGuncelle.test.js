// @ts-check
import bcrypt from 'bcryptjs';
import { describe, expect, test } from 'vitest';
import { adminGuncelle } from '../prisma/adminGuncelle.js';

/** Bellekte tek tablo tutan sahte prisma. */
function sahtePrisma(/** @type {any[]} */ baslangic = []) {
  const satirlar = [...baslangic];
  const prisma = {
    admin: {
      findUnique: async (/** @type {any} */ { where }) => satirlar.find((a) => a.eposta === where.eposta) ?? null,
      upsert: async (/** @type {any} */ { where, update, create }) => {
        const mevcut = satirlar.find((a) => a.eposta === where.eposta);
        if (mevcut) Object.assign(mevcut, update);
        else satirlar.push({ aktif: true, ...create });
      },
    },
  };
  return { prisma, satirlar };
}

describe('adminGuncelle', () => {
  test('hesap yoksa küçük harfli e-postayla oluşturur', async () => {
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: '  Admin@Ornek.COM ', adminSifre: 'ilk-sifre' })).toBe('olusturuldu');
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].eposta).toBe('admin@ornek.com');
    expect(await bcrypt.compare('ilk-sifre', satirlar[0].sifreHash)).toBe(true);
  });

  test('hesap varsa parolayı değiştirir, etkinleştirir ve diğer alanlara dokunmaz', async () => {
    const eski = { adSoyad: 'Ayşe', eposta: 'admin@ornek.com', sifreHash: await bcrypt.hash('eski', 4), aktif: false };
    const { prisma, satirlar } = sahtePrisma([eski]);
    expect(await adminGuncelle(prisma, { adminEposta: 'ADMIN@ornek.com', adminSifre: 'yeni-sifre' })).toBe('guncellendi');
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].adSoyad).toBe('Ayşe');
    expect(satirlar[0].aktif).toBe(true);
    expect(await bcrypt.compare('yeni-sifre', satirlar[0].sifreHash)).toBe(true);
  });

  test('değerlerden biri eksikse hiçbir şey yapmaz', async () => {
    const { prisma, satirlar } = sahtePrisma();
    expect(await adminGuncelle(prisma, { adminEposta: 'a@b.com' })).toBe('atlandi');
    expect(await adminGuncelle(prisma, { adminSifre: 'x' })).toBe('atlandi');
    expect(await adminGuncelle(prisma, {})).toBe('atlandi');
    expect(satirlar).toHaveLength(0);
  });
});
