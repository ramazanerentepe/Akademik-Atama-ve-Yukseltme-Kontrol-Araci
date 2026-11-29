// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { afterEach, describe, expect, test, vi } from 'vitest';
import { utcOturumu } from '../src/config/db.js';
import { ayarlariOku } from '../src/config/ayarlar.js';
import { depolariOlustur } from '../src/repositories/index.js';
import { hataCevir, islem } from '../src/repositories/islem.js';
import { kuralSetiService } from '../src/services/kuralSetiService.js';
import { adminBaslat, SIFIRLAMA_UYARISI } from '../src/services/adminBaslatmaService.js';
import { olumculHataIsleyicileriKur } from '../src/utils/olumcul.js';
import { bellekDepolar } from './yardimcilar/bellekDepolar.js';

afterEach(() => vi.restoreAllMocks());

const kodlu = (/** @type {string} */ code) => Object.assign(new Error('x'), { code });
const MESGUL = { durum: 503, message: 'Veritabanı meşgul, lütfen tekrar deneyin' };

describe('havuz oturumu UTC', () => {
  test('her yeni bağlantıda SET time_zone çalışır', () => {
    /** @type {((b: any) => void)[]} */
    const dinleyiciler = [];
    utcOturumu({ pool: { on: (olay, fn) => { if (olay === 'connection') dinleyiciler.push(fn); } } });
    expect(dinleyiciler).toHaveLength(1);
    const sorgular = /** @type {string[]} */ ([]);
    dinleyiciler[0]({ query: (/** @type {string} */ sql) => sorgular.push(sql) });
    expect(sorgular).toEqual(["SET time_zone = '+00:00'"]);
  });
});

describe('hataCevir', () => {
  test('kilitlenme ve kilit zaman aşımı "meşgul" 503 olur', () => {
    expect(hataCevir(kodlu('ER_LOCK_DEADLOCK'))).toMatchObject(MESGUL);
    expect(hataCevir(kodlu('ER_LOCK_WAIT_TIMEOUT'))).toMatchObject(MESGUL);
  });

  test('bağlantı sayısı aşımı ve kapanmış havuz bağlantı 503 mesajına eşlenir', () => {
    expect(hataCevir(kodlu('ER_CON_COUNT_ERROR'))).toMatchObject({ durum: 503, message: 'Veritabanına ulaşılamıyor' });
    expect(hataCevir(new Error('Pool is closed.'))).toMatchObject({ durum: 503, message: 'Veritabanına ulaşılamıyor' });
  });
});

describe('islem yeniden deneme ve bağlantı bırakma', () => {
  /** @param {{ rollbackHatasi?: boolean }} [o] */
  function havuz({ rollbackHatasi = false } = {}) {
    const olaylar = /** @type {string[]} */ ([]);
    const baglanti = {
      beginTransaction: async () => void olaylar.push('begin'),
      commit: async () => void olaylar.push('commit'),
      rollback: async () => {
        olaylar.push('rollback');
        if (rollbackHatasi) throw new Error('kopuk');
      },
      release: () => void olaylar.push('release'),
      destroy: () => void olaylar.push('destroy'),
    };
    return { olaylar, getConnection: async () => baglanti };
  }

  test('deadlock bir kez yeniden denenir ve ikinci denemede başarılı olursa sonuç döner', async () => {
    const h = havuz();
    let sayac = 0;
    const sonuc = await islem(h, async () => {
      if (++sayac === 1) throw kodlu('ER_LOCK_DEADLOCK');
      return 'tamam';
    });
    expect(sonuc).toBe('tamam');
    expect(sayac).toBe(2);
    expect(h.olaylar).toEqual(['begin', 'rollback', 'release', 'begin', 'commit', 'release']);
  });

  test('kilit bekleme zaman aşımı da yeniden denenir; ikinci hata 503 meşgul olur (üçüncü deneme yok)', async () => {
    const h = havuz();
    let sayac = 0;
    await expect(islem(h, async () => {
      sayac++;
      throw kodlu('ER_LOCK_WAIT_TIMEOUT');
    })).rejects.toMatchObject(MESGUL);
    expect(sayac).toBe(2);
  });

  test('diğer hatalar yeniden denenmez', async () => {
    let sayac = 0;
    await expect(islem(havuz(), async () => {
      sayac++;
      throw new Error('patladı');
    })).rejects.toThrow('patladı');
    expect(sayac).toBe(1);
  });

  test('rollback başarısızsa bağlantı destroy edilir, başarılıysa release', async () => {
    const kotu = havuz({ rollbackHatasi: true });
    await expect(islem(kotu, async () => { throw new Error('patladı'); })).rejects.toThrow('patladı');
    expect(kotu.olaylar).toEqual(['begin', 'rollback', 'destroy']);
    const iyi = havuz();
    await expect(islem(iyi, async () => { throw new Error('patladı'); })).rejects.toThrow('patladı');
    expect(iyi.olaylar).toEqual(['begin', 'rollback', 'release']);
  });
});

describe('kuralSetiService yazma kilidi', () => {
  test('hedef okunmadan önce kural seti satırı aynı bağlantıda FOR UPDATE ile kilitlenir', async () => {
    const cagrilar = /** @type {string[]} */ ([]);
    const baglanti = {
      beginTransaction: async () => void cagrilar.push('BEGIN'),
      commit: async () => void cagrilar.push('COMMIT'),
      rollback: async () => void cagrilar.push('ROLLBACK'),
      release: () => void cagrilar.push('RELEASE'),
      execute: async (/** @type {string} */ sql) => {
        cagrilar.push(sql);
        if (sql.includes('FROM kural_setleri')) return [[{ id: 1, ad: 'k', versiyon: '1' }], []];
        if (sql.startsWith('UPDATE')) return [{ affectedRows: 1 }, []];
        return [[], []];
      },
    };
    const havuz = { getConnection: async () => baglanti, execute: async () => { throw new Error('havuz kullanılmamalı'); } };
    const servis = kuralSetiService({ depolar: depolariOlustur(havuz), dogrula: () => {} });
    await servis.puanSecenegiGuncelle(3, { puan: 5 }).catch(() => {});
    expect(cagrilar[0]).toBe('BEGIN');
    expect(cagrilar[1]).toMatch(/FROM kural_setleri .*FOR UPDATE$/);
    const ilkOkuma = cagrilar.findIndex((s) => s.includes('FROM kategoriler'));
    expect(ilkOkuma).toBeGreaterThan(1);
    const guncelleme = cagrilar.findIndex((s) => s.startsWith('UPDATE puan_secenekleri'));
    expect(guncelleme).toBeGreaterThan(ilkOkuma);
  });
});

describe('admin açılışı', () => {
  test('sifirlandi sonucunda uyarı loglanır', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const depolar = bellekDepolar({ adminler: [{ id: 1, adSoyad: 'A', eposta: 'a@b.com', sifreHash: 'h', aktif: true, oturumSurumu: 0 }] });
    expect(await adminBaslat(depolar, { eposta: 'a@b.com', sifre: 'guclu-sifre-2026', sifirla: true })).toBe('sifirlandi');
    expect(uyari).toHaveBeenCalledWith(SIFIRLAMA_UYARISI);
    expect(SIFIRLAMA_UYARISI).toBe(
      'UYARI: Admin şifresi sıfırlandı; ADMIN_SIFRE_SIFIRLA değişkenini kaldırıp yeniden başlatın (aksi halde her açılışta sıfırlanır).',
    );
  });

  test('oluşturma ve mevcut sonuçlarında sıfırlama uyarısı yoktur', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const depolar = bellekDepolar({ adminler: [] });
    await adminBaslat(depolar, { eposta: 'a@b.com', sifre: 'guclu-sifre-2026' });
    await adminBaslat(depolar, { eposta: 'a@b.com', sifre: 'guclu-sifre-2026' });
    expect(uyari).not.toHaveBeenCalled();
  });

  test('ADMIN_EPOSTA e-posta biçiminde değilse açık Türkçe hatayla durur', () => {
    const temel = { JWT_GIZLI: 's', DB_KULLANICI: 'u', DB_SIFRE: 'p' };
    expect(() => ayarlariOku({ ...temel, ADMIN_EPOSTA: 'admin' })).toThrow('ADMIN_EPOSTA geçerli bir e-posta adresi değil');
    expect(() => ayarlariOku({ ...temel, ADMIN_EPOSTA: 'a@b' })).toThrow('ADMIN_EPOSTA');
    expect(ayarlariOku({ ...temel, ADMIN_EPOSTA: ' a@b.com ' }).admin.eposta).toBe(' a@b.com ');
    expect(ayarlariOku({ ...temel, ADMIN_EPOSTA: '' }).admin.eposta).toBe('');
    expect(ayarlariOku(temel).admin.eposta).toBeUndefined();
  });
});

describe('olumculHataIsleyicileriKur', () => {
  function kur(/** @type {() => Promise<void>} */ kapat, zamanAsimiMs = 5000) {
    /** @type {Record<string, (a: any) => any>} */
    const dinleyiciler = {};
    const cikislar = /** @type {number[]} */ ([]);
    const loglar = /** @type {string[]} */ ([]);
    olumculHataIsleyicileriKur({
      proc: { on: (olay, fn) => void (dinleyiciler[olay] = fn), exit: (kod) => void cikislar.push(kod) },
      kapat,
      log: (m) => loglar.push(m),
      zamanAsimiMs,
    });
    return { dinleyiciler, cikislar, loglar };
  }

  test('iki olay için de işleyici kurulur; loglar, kapatır ve 1 ile çıkar', async () => {
    const kapat = vi.fn(async () => {});
    const { dinleyiciler, cikislar, loglar } = kur(kapat);
    expect(Object.keys(dinleyiciler).sort()).toEqual(['uncaughtException', 'unhandledRejection']);
    await dinleyiciler.unhandledRejection(Object.assign(new Error('mysql://u:gizli@h bozuldu'), { code: 'X' }));
    expect(kapat).toHaveBeenCalledTimes(1);
    expect(cikislar).toEqual([1]);
    expect(loglar[0]).toContain('[X]');
    expect(loglar[0]).not.toContain('at '); // yığın yazılmaz
  });

  test('kapatma takılırsa zaman aşımından sonra yine 1 ile çıkar', async () => {
    const { dinleyiciler, cikislar } = kur(() => new Promise(() => {}), 20);
    await dinleyiciler.uncaughtException(new Error('x'));
    expect(cikislar).toEqual([1]);
  });

  test('kapatma hata verse de çıkılır; ikinci olay tekrar çalıştırmaz', async () => {
    const kapat = vi.fn(async () => { throw new Error('havuz'); });
    const { dinleyiciler, cikislar } = kur(kapat);
    await dinleyiciler.uncaughtException(new Error('x'));
    await dinleyiciler.unhandledRejection('metin');
    expect(kapat).toHaveBeenCalledTimes(1);
    expect(cikislar).toEqual([1]);
  });
});
