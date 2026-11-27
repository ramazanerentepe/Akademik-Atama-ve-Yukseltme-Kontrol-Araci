// @ts-check
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { seedYukle } from '../prisma/seedYukle.js';
import { seedOku } from './yardimcilar/seedDepo.js';

const TABLOLAR = [
  'puanSecenegi', 'faaliyetTuru', 'kosul', 'baslicaEserKurali', 'tavan', 'yazarCarpani', 'kategori', 'kuralSeti', 'admin',
];

/** Çağrıları sırayla kaydeden sahte prisma. */
function sahtePrisma() {
  /** @type {{ tablo: string, islem: string, arg: any }[]} */
  const cagrilar = [];
  /** @type {any} */
  const tx = {};
  for (const tablo of TABLOLAR) {
    tx[tablo] = {};
    for (const islem of ['deleteMany', 'create', 'createMany']) {
      tx[tablo][islem] = async (/** @type {any} */ arg) => {
        cagrilar.push({ tablo, islem, arg });
      };
    }
  }
  const prisma = { $transaction: async (/** @type {any} */ fn) => fn(tx) };
  const yazilan = (/** @type {string} */ tablo) =>
    cagrilar.filter((c) => c.tablo === tablo && c.islem === 'createMany').flatMap((c) => c.arg.data);
  return { prisma, cagrilar, yazilan };
}

const ADMIN = { adminEposta: '  Admin@Akademik-Puan.TEST ', adminSifre: 'deneme-sifresi' };

afterEach(() => vi.restoreAllMocks());

describe('seedYukle', () => {
  test('zayıf ADMIN_SIFRE için şifreyi içermeyen uyarı verir; kurallı şifrede uyarı yok', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await seedYukle(sahtePrisma().prisma, { adminEposta: 'a@b.test', adminSifre: 'kisa1' });
    expect(uyari).toHaveBeenCalledTimes(1);
    expect(String(uyari.mock.calls[0][0])).toContain('ADMIN_SIFRE güvenlik kuralına uymuyor');
    expect(JSON.stringify(uyari.mock.calls)).not.toContain('kisa1');
    uyari.mockClear();
    await seedYukle(sahtePrisma().prisma, { adminEposta: 'a@b.test', adminSifre: 'guclu-sifre-2026' });
    expect(uyari).not.toHaveBeenCalled();
  });

  test('her tabloya JSON dosyalarındaki sayıda kayıt yazar', async () => {
    const { prisma, yazilan } = sahtePrisma();
    await seedYukle(prisma, ADMIN);
    const tablo1 = seedOku('tablo1.json');
    expect(yazilan('faaliyetTuru')).toHaveLength(tablo1.length);
    expect(yazilan('puanSecenegi')).toHaveLength(
      tablo1.reduce((/** @type {number} */ t, /** @type {any} */ x) => t + (x.secenekler?.length ?? 0), 0),
    );
    expect(yazilan('yazarCarpani')).toHaveLength(12);
    expect(yazilan('kategori')).toHaveLength(seedOku('kural-seti.json').kategoriler.length);
    expect(yazilan('tavan')).toHaveLength(seedOku('tavanlar.json').length);
    expect(yazilan('kosul')).toHaveLength(seedOku('kosullar.json').length);
    expect(yazilan('baslicaEserKurali')).toHaveLength(seedOku('baslica-eser.json').length);
  });

  test('puan seçenekleri doğru faaliyet türüne bağlanır', async () => {
    const { prisma, yazilan } = sahtePrisma();
    await seedYukle(prisma, ADMIN);
    const tur = yazilan('faaliyetTuru').find((/** @type {any} */ t) => t.kod === 'A-1a');
    const secenekler = yazilan('puanSecenegi').filter((/** @type {any} */ s) => s.faaliyetTuruId === tur.id);
    expect(secenekler.map((/** @type {any} */ s) => s.secenekKodu)).toContain('yuzde10');
  });

  test('üst koşullar alt koşullardan önce yazılır', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await seedYukle(prisma, ADMIN);
    const yazildi = new Set();
    for (const c of cagrilar.filter((x) => x.tablo === 'kosul' && x.islem === 'createMany')) {
      for (const k of c.arg.data) {
        if (k.ustKosulId != null) expect(yazildi.has(k.ustKosulId)).toBe(true);
      }
      c.arg.data.forEach((/** @type {any} */ k) => yazildi.add(k.id));
    }
    expect(yazildi.size).toBe(seedOku('kosullar.json').length);
  });

  test('silme yazmadan önce yapılır ve çocuk tablolar ebeveynden önce silinir', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await seedYukle(prisma, ADMIN);
    const ilkYazma = cagrilar.findIndex((c) => c.islem !== 'deleteMany');
    expect(cagrilar.slice(0, ilkYazma).every((c) => c.islem === 'deleteMany')).toBe(true);
    const silinen = cagrilar.slice(0, ilkYazma).map((c) => c.tablo);
    expect(silinen.indexOf('puanSecenegi')).toBeLessThan(silinen.indexOf('faaliyetTuru'));
    expect(silinen.indexOf('faaliyetTuru')).toBeLessThan(silinen.indexOf('kuralSeti'));
  });

  test('admin e-postası küçük harfe çevrilir, şifre bcrypt özeti olarak yazılır', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await seedYukle(prisma, ADMIN);
    const { data } = /** @type {any} */ (cagrilar.find((c) => c.tablo === 'admin' && c.islem === 'create')).arg;
    expect(data.eposta).toBe('admin@akademik-puan.test');
    expect(data.sifreHash).not.toBe(ADMIN.adminSifre);
    expect(data.sifreHash).toHaveLength(60);
    expect(await bcrypt.compare(ADMIN.adminSifre, data.sifreHash)).toBe(true);
  });

  test('admin bilgisi eksikse Türkçe hata verir ve hiçbir şey yazmaz', async () => {
    const { prisma, cagrilar } = sahtePrisma();
    await expect(seedYukle(prisma, { adminEposta: 'a@b.test' })).rejects.toThrow('ADMIN_SIFRE');
    await expect(seedYukle(prisma, {})).rejects.toThrow('ADMIN_EPOSTA');
    expect(cagrilar).toHaveLength(0);
  });
});
