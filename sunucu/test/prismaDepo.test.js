// @ts-check
import { describe, expect, test } from 'vitest';
import { prismaDepo } from '../src/depo/prismaDepo.js';

/** admin.findUnique çağrılarını kaydeden sahte prisma. */
function sahtePrisma() {
  /** @type {any[]} */
  const cagrilar = [];
  const prisma = {
    admin: {
      findUnique: async (/** @type {any} */ arguman) => {
        cagrilar.push(arguman);
        return { id: 1, eposta: 'a@x.com', aktif: true, sifreHash: 'h', oturumSurumu: 5 };
      },
    },
  };
  return { prisma, cagrilar };
}

describe('prismaDepo admin okumaları', () => {
  test('adminBul oturumSurumu alanını da ister (giriş doğru sv imzalasın)', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    const admin = await prismaDepo(prisma).adminBul('a@x.com');
    expect(cagrilar[0].select).toMatchObject({ id: true, eposta: true, sifreHash: true, aktif: true, oturumSurumu: true });
    expect(admin?.oturumSurumu).toBe(5);
  });

  test('adminIdIleBul oturumSurumu alanını ister ve özet taşımaz', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await prismaDepo(prisma).adminIdIleBul(1);
    expect(cagrilar[0].select.oturumSurumu).toBe(true);
    expect(cagrilar[0].select.sifreHash).toBeUndefined();
  });
});
