// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test, vi } from 'vitest';
import { adminRepository } from '../src/repositories/adminRepository.js';
import { kuralSetiRepository } from '../src/repositories/kuralSetiRepository.js';
import { depolariOlustur } from '../src/repositories/index.js';
import { hataCevir, islem } from '../src/repositories/islem.js';
import { veritabaniHazirBekle } from '../src/config/db.js';

/**
 * execute çağrılarını kaydeden sahte bağlantı; her çağrıya sıradaki yanıtı verir.
 * @param {any[]} yanitlar
 */
function sahteBaglanti(yanitlar = []) {
  /** @type {{ sql: string, p: any[] }[]} */
  const cagrilar = [];
  const sira = [...yanitlar];
  return {
    cagrilar,
    execute: async (/** @type {string} */ sql, /** @type {any[]} */ p) => {
      cagrilar.push({ sql, p });
      const y = sira.length ? sira.shift() : [];
      if (y instanceof Error) throw y;
      return [y, []];
    },
  };
}

describe('hataCevir', () => {
  test('bağlantı hataları 503 olur, diğerleri değişmez', () => {
    for (const code of ['ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ETIMEDOUT']) {
      expect(hataCevir(Object.assign(new Error('x'), { code }))).toMatchObject({ durum: 503, message: 'Veritabanına ulaşılamıyor' });
    }
    const baska = Object.assign(new Error('x'), { code: 'ER_PARSE_ERROR' });
    expect(hataCevir(baska)).toBe(baska);
  });
});

describe('adminRepository', () => {
  test('epostaIleBul hazırlanmış ifade kullanır ve aktif alanını mantıksala çevirir', async () => {
    const db = sahteBaglanti([[{ id: 1, eposta: 'a@x.com', sifreHash: 'h', aktif: 1, oturumSurumu: 5 }]]);
    const admin = await adminRepository(db).epostaIleBul('a@x.com');
    expect(db.cagrilar[0].sql).toContain('oturum_surumu AS oturumSurumu');
    expect(db.cagrilar[0].p).toEqual(['a@x.com']);
    expect(admin).toEqual({ id: 1, eposta: 'a@x.com', sifreHash: 'h', aktif: true, oturumSurumu: 5 });
  });

  test('kimlikBilgisi ad soyadı da getirir (GET /api/admin/ben adSoyad döner)', async () => {
    const db = sahteBaglanti([[{ id: 1, adSoyad: 'Ali Admin', eposta: 'a@x.com', sifreHash: 'h', aktif: 1, oturumSurumu: 0 }]]);
    const admin = await adminRepository(db).kimlikBilgisi(1);
    expect(db.cagrilar[0].sql).toContain('ad_soyad AS adSoyad');
    expect(admin?.adSoyad).toBe('Ali Admin');
  });

  test('idIleBul özet taşımaz', async () => {
    const db = sahteBaglanti([[]]);
    expect(await adminRepository(db).idIleBul(9)).toBeNull();
    expect(db.cagrilar[0].sql).not.toContain('sifre_hash');
  });

  test('listele güvenli alanları id sırasıyla ister', async () => {
    const db = sahteBaglanti([[{ id: 1, adSoyad: 'A', eposta: 'a@x.com', aktif: 0, olusturmaTarihi: new Date(0) }]]);
    const liste = await adminRepository(db).listele();
    expect(db.cagrilar[0].sql).toContain('ORDER BY id ASC');
    expect(db.cagrilar[0].sql).not.toContain('sifre_hash');
    expect(liste[0].aktif).toBe(false);
  });

  test('olustur ER_DUP_ENTRY hatasını 409 yapar', async () => {
    const db = sahteBaglanti([Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' })]);
    await expect(adminRepository(db).olustur({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h' })).rejects.toMatchObject({
      durum: 409,
      message: 'Bu e-posta ile kayıtlı bir admin zaten var',
    });
  });

  test('aktifliginiAyarla aktif satırları FOR UPDATE ile kilitler; son admin 400', async () => {
    const db = sahteBaglanti([[{ id: 1 }], [{ id: 1, adSoyad: 'A', eposta: 'a@x.com', aktif: 1, olusturmaTarihi: new Date(0) }]]);
    await expect(adminRepository(db).aktifliginiAyarla(1, false)).rejects.toMatchObject({ durum: 400, message: 'Son aktif admin pasifleştirilemez' });
    expect(db.cagrilar[0].sql).toMatch(/FOR UPDATE$/);
  });

  test('aktifliginiAyarla bulunamayan admin için 404', async () => {
    const db = sahteBaglanti([[{ id: 1 }, { id: 2 }], []]);
    await expect(adminRepository(db).aktifliginiAyarla(9, false)).rejects.toMatchObject({ durum: 404 });
  });

  test('sifresiniGuncelle oturum sürümünü artırır ve yenisini döner', async () => {
    const db = sahteBaglanti([{ affectedRows: 1 }, [{ oturumSurumu: 6 }]]);
    expect(await adminRepository(db).sifresiniGuncelle(1, 'yeni-hash')).toBe(6);
    expect(db.cagrilar[0].sql).toContain('oturum_surumu = oturum_surumu + 1');
  });
});

describe('kuralSetiRepository', () => {
  test('kural seti yoksa 404', async () => {
    const db = sahteBaglanti([[]]);
    await expect(kuralSetiRepository(db).satirlari()).rejects.toMatchObject({ durum: 404, message: 'Kural seti bulunamadı' });
  });

  test('seçenekleri faaliyet türüne bağlar, tinyint alanları mantıksala çevirir', async () => {
    const db = {
      execute: async (/** @type {string} */ sql) => {
        if (sql.includes('FROM kural_setleri')) return [[{ id: 1 }]];
        if (sql.includes('FROM faaliyet_turleri WHERE')) return [[{ id: 7, aktif: 1 }]];
        if (sql.includes('FROM puan_secenekleri')) return [[{ id: 3, faaliyetTuruId: 7 }]];
        if (sql.includes('FROM kosullar')) return [[{ id: 1, tuketir: 1, referansToplam: 0 }]];
        return [[]];
      },
    };
    const s = await kuralSetiRepository(db).satirlari();
    expect(s.faaliyetTurleri[0]).toEqual({ id: 7, aktif: true, secenekler: [{ id: 3, faaliyetTuruId: 7 }] });
    expect(s.kosullar[0]).toEqual({ id: 1, tuketir: true, referansToplam: false });
  });

  test('güncelleme yalnızca tanımlı alanları yazar, JSON metne çevrilir', async () => {
    const db = sahteBaglanti([{ affectedRows: 1 }]);
    await kuralSetiRepository(db).faaliyetTuruGuncelle(4, { yontemParametreleri: { a: 1 }, aktif: false });
    expect(db.cagrilar[0].sql).toBe('UPDATE faaliyet_turleri SET yontem_parametreleri = ?, aktif = ? WHERE id = ?');
    expect(db.cagrilar[0].p).toEqual(['{"a":1}', 0, 4]);
  });

  test('aciklama null yazılır; olmayan kayıt 404', async () => {
    const db = sahteBaglanti([{ affectedRows: 0 }]);
    await expect(kuralSetiRepository(db).faaliyetTuruGuncelle(4, { aciklama: null })).rejects.toMatchObject({ durum: 404 });
    expect(db.cagrilar[0].p).toEqual([null, 4]);
  });
});

describe('islem', () => {
  /** @param {{ hata?: boolean }} [o] */
  function sahteHavuz({ hata = false } = {}) {
    const olaylar = /** @type {string[]} */ ([]);
    const baglanti = {
      beginTransaction: async () => void olaylar.push('begin'),
      commit: async () => void olaylar.push('commit'),
      rollback: async () => void olaylar.push('rollback'),
      release: () => void olaylar.push('release'),
      execute: async () => [[], []],
    };
    return { olaylar, getConnection: async () => { if (hata) throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); return baglanti; } };
  }

  test('başarıda commit, hatada rollback; bağlantı her zaman bırakılır', async () => {
    const h1 = sahteHavuz();
    await islem(h1, async () => 1);
    expect(h1.olaylar).toEqual(['begin', 'commit', 'release']);
    const h2 = sahteHavuz();
    await expect(islem(h2, async () => { throw new Error('patladı'); })).rejects.toThrow('patladı');
    expect(h2.olaylar).toEqual(['begin', 'rollback', 'release']);
  });

  test('bağlantı alınamazsa 503', async () => {
    await expect(islem(sahteHavuz({ hata: true }), async () => 1)).rejects.toMatchObject({ durum: 503 });
  });

  test('zaten bağlantı olan db üzerinde yeni transaction açmaz', async () => {
    const baglanti = { execute: async () => [[], []] };
    expect(await islem(baglanti, async (b) => b)).toBe(baglanti);
  });

  test('depolariOlustur.islem aynı bağlantıya bağlı depoları verir', async () => {
    const havuz = sahteHavuz();
    const depolar = depolariOlustur(havuz);
    await depolar.islem(async (d) => {
      expect(typeof d.kuralSeti.satirlari).toBe('function');
      expect(typeof d.admin.listele).toBe('function');
    });
    expect(havuz.olaylar).toEqual(['begin', 'commit', 'release']);
  });
});

describe('veritabaniHazirBekle', () => {
  test('hazır olana kadar artan aralıkla yeniden dener', async () => {
    let sayac = 0;
    const havuz = { query: async () => { if (++sayac < 3) throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); } };
    const beklemeler = /** @type {number[]} */ ([]);
    await veritabaniHazirBekle(havuz, { bekleyici: async (ms) => void beklemeler.push(ms), log: () => {} });
    expect(sayac).toBe(3);
    expect(beklemeler).toEqual([1000, 2000]);
  });

  test('süre dolunca hatayla reddeder', async () => {
    let an = 0;
    const havuz = { query: async () => { throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); } };
    const bekleyici = vi.fn(async (/** @type {number} */ ms) => void (an += ms));
    await expect(
      veritabaniHazirBekle(havuz, { sureMs: 10_000, bekleyici, simdi: () => an, log: () => {} }),
    ).rejects.toThrow(/10 sn içinde bağlanılamadı \(ECONNREFUSED\)/);
    expect(bekleyici).toHaveBeenCalled();
  });
});
