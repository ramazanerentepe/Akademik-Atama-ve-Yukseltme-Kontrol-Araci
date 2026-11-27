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

describe('prismaDepo admin yönetimi', () => {
  const OZET = ['adSoyad', 'aktif', 'eposta', 'id', 'olusturmaTarihi'];

  test('adminKimlikBilgisi özet ve oturumSurumu ister', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await prismaDepo(prisma).adminKimlikBilgisi(1);
    expect(cagrilar[0].select).toMatchObject({ sifreHash: true, oturumSurumu: true });
  });

  test('adminleriListele id sırasıyla yalnızca güvenli alanları ister', async () => {
    /** @type {any} */
    let arguman;
    const prisma = { admin: { findMany: async (/** @type {any} */ a) => ((arguman = a), []) } };
    await prismaDepo(prisma).adminleriListele();
    expect(arguman.orderBy).toEqual({ id: 'asc' });
    expect(Object.keys(arguman.select).sort()).toEqual(OZET);
  });

  test('adminOlustur güvenli alanları seçer, P2002 hatasını 409 yapar', async () => {
    /** @type {any} */
    let arguman;
    const prisma = { admin: { create: async (/** @type {any} */ a) => ((arguman = a), { id: 7 }) } };
    await prismaDepo(prisma).adminOlustur({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h' });
    expect(arguman.data).toEqual({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h' });
    expect(Object.keys(arguman.select).sort()).toEqual(OZET);

    const cakisan = { admin: { create: async () => { throw Object.assign(new Error('x'), { code: 'P2002' }); } } };
    await expect(prismaDepo(cakisan).adminOlustur({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h' })).rejects.toMatchObject({
      durum: 409,
      message: 'Bu e-posta ile kayıtlı bir admin zaten var',
    });
  });

  /** @param {{ aktifSayisi: number, hedef: any }} d */
  function islemliPrisma({ aktifSayisi, hedef }) {
    /** @type {any[]} */
    const guncellemeler = [];
    const tx = {
      $queryRaw: async () => Array.from({ length: aktifSayisi }, (_, i) => ({ id: i + 1 })),
      admin: {
        findUnique: async () => hedef,
        update: async (/** @type {any} */ a) => (guncellemeler.push(a), { ...hedef, ...a.data }),
      },
    };
    return { prisma: { $transaction: async (/** @type {any} */ fn) => fn(tx) }, guncellemeler };
  }

  test('adminAktifliginiAyarla pasifleştirirken oturumSurumu artırır', async () => {
    const hedef = { id: 2, adSoyad: 'V', eposta: 'v@x.com', aktif: true, olusturmaTarihi: new Date() };
    const { prisma, guncellemeler } = islemliPrisma({ aktifSayisi: 2, hedef });
    await prismaDepo(prisma).adminAktifliginiAyarla(2, false);
    expect(guncellemeler[0].data).toEqual({ aktif: false, oturumSurumu: { increment: 1 } });
  });

  test('adminAktifliginiAyarla etkinleştirirken oturumSurumu değiştirmez', async () => {
    const hedef = { id: 3, adSoyad: 'P', eposta: 'p@x.com', aktif: false, olusturmaTarihi: new Date() };
    const { prisma, guncellemeler } = islemliPrisma({ aktifSayisi: 1, hedef });
    await prismaDepo(prisma).adminAktifliginiAyarla(3, true);
    expect(guncellemeler[0].data).toEqual({ aktif: true });
  });

  test('adminAktifliginiAyarla son aktif admini reddeder, yoksa 404 verir', async () => {
    const hedef = { id: 1, adSoyad: 'A', eposta: 'a@x.com', aktif: true, olusturmaTarihi: new Date() };
    const son = islemliPrisma({ aktifSayisi: 1, hedef });
    await expect(prismaDepo(son.prisma).adminAktifliginiAyarla(1, false)).rejects.toMatchObject({ durum: 400 });
    expect(son.guncellemeler).toHaveLength(0);
    const yok = islemliPrisma({ aktifSayisi: 2, hedef: null });
    await expect(prismaDepo(yok.prisma).adminAktifliginiAyarla(9, false)).rejects.toMatchObject({ durum: 404 });
  });

  test('adminSifresiniGuncelle özeti yazar, oturumSurumu artırır ve yeni sürümü döner', async () => {
    /** @type {any} */
    let arguman;
    const prisma = { admin: { update: async (/** @type {any} */ a) => ((arguman = a), { oturumSurumu: 6 }) } };
    expect(await prismaDepo(prisma).adminSifresiniGuncelle(1, 'yeni-hash')).toBe(6);
    expect(arguman.data).toEqual({ sifreHash: 'yeni-hash', oturumSurumu: { increment: 1 } });
    expect(arguman.select).toEqual({ oturumSurumu: true });
  });
});
