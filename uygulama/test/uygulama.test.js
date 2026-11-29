// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { afterEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { uygulamaOlustur } from '../src/app.js';
import { ayarlariOku } from '../src/config/ayarlar.js';
import { hataYakalayici } from '../src/middleware/hata.js';
import { HttpHatasi } from '../src/utils/HttpHatasi.js';
import express from 'express';

const ayarlar = { jwtGizli: 'gizli', jwtSure: '8h' };

describe('uygulama iskeleti', () => {
  test('GET /api/saglik', async () => {
    const res = await request(uygulamaOlustur({ depolar: {}, ayarlar })).get('/api/saglik');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok' });
  });

  test('X-Powered-By başlığı gönderilmez', async () => {
    const res = await request(uygulamaOlustur({ depolar: {}, ayarlar })).get('/api/saglik');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('tanımsız /api yolu 404', async () => {
    const res = await request(uygulamaOlustur({ depolar: {}, ayarlar })).get('/api/yok');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ hata: 'Bulunamadı' });
  });
});

describe('hataYakalayici', () => {
  afterEach(() => vi.restoreAllMocks());

  function testUygulamasi() {
    const app = express();
    app.use(express.json({ limit: '10b' }));
    app.get('/http', () => {
      throw new HttpHatasi(409, 'Çakışma', { alan: 'ad' });
    });
    app.get('/zod', () => {
      z.object({ ad: z.string() }).parse({});
    });
    app.get('/beklenmeyen', () => {
      throw new Error('veritabanı parolası: gizli');
    });
    app.post('/govde', (req, res) => res.json(req.body));
    app.use(hataYakalayici);
    return app;
  }

  test('HttpHatasi durum ve mesajla döner', async () => {
    const res = await request(testUygulamasi()).get('/http');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ hata: 'Çakışma', ayrinti: { alan: 'ad' } });
  });

  test('zod hatası 400 ve ayrıntı döner', async () => {
    const res = await request(testUygulamasi()).get('/zod');
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Geçersiz istek');
    expect(res.body.ayrinti[0].path).toEqual(['ad']);
  });

  test('bozuk JSON gövdesi 400 döner ve sunucu hatası olarak günlüklenmez', async () => {
    const gunluk = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(testUygulamasi())
      .post('/govde')
      .set('Content-Type', 'application/json')
      .send('{bozuk');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ hata: 'Geçersiz istek' });
    expect(gunluk).not.toHaveBeenCalled();
  });

  test('çok büyük gövde 413 döner', async () => {
    const gunluk = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(testUygulamasi())
      .post('/govde')
      .send({ uzun: 'x'.repeat(100) });
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ hata: 'İstek gövdesi çok büyük' });
    expect(gunluk).not.toHaveBeenCalled();
  });

  test('beklenmeyen hata 500 döner ve iç ayrıntı sızdırmaz', async () => {
    const gunluk = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(testUygulamasi()).get('/beklenmeyen');
    expect(gunluk).toHaveBeenCalledOnce();
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ hata: 'Sunucu hatası' });
    expect(JSON.stringify(res.body)).not.toContain('parola');
  });
});


describe('ayarlariOku', () => {
  const temel = { JWT_GIZLI: 's', DB_KULLANICI: 'u', DB_SIFRE: 'p' };

  test('JWT_GIZLI yoksa hata fırlatır', () => {
    expect(() => ayarlariOku({ DB_KULLANICI: 'u', DB_SIFRE: 'p' })).toThrow('JWT_GIZLI tanımlı değil');
  });

  test('DB_KULLANICI ve DB_SIFRE zorunludur', () => {
    expect(() => ayarlariOku({ JWT_GIZLI: 's', DB_SIFRE: 'p' })).toThrow('DB_KULLANICI tanımlı değil');
    expect(() => ayarlariOku({ JWT_GIZLI: 's', DB_KULLANICI: 'u' })).toThrow('DB_SIFRE tanımlı değil');
  });

  test('varsayılanlar', () => {
    expect(ayarlariOku(temel)).toEqual({
      port: 8000,
      jwtGizli: 's',
      jwtSure: '8h',
      nodeEnv: 'development',
      guvenilirVekil: null,
      db: { host: '127.0.0.1', port: 3306, adi: 'akademik_puan', kullanici: 'u', sifre: 'p' },
      redis: { host: '127.0.0.1', port: 6379, sifre: undefined },
      admin: { eposta: undefined, sifre: undefined, sifirla: false },
    });
  });

  test('port: UYGULAMA_PORT, yoksa PORT, yoksa 8000', () => {
    expect(ayarlariOku({ ...temel, UYGULAMA_PORT: '4000', PORT: '5173' }).port).toBe(4000);
    expect(ayarlariOku({ ...temel, PORT: '5173' }).port).toBe(5173);
  });

  test('DB ve admin değişkenleri okunur', () => {
    const a = ayarlariOku({
      ...temel, DB_HOST: 'mysql', DB_PORT: '3307', DB_ADI: 'x', JWT_SURE: '1h',
      ADMIN_EPOSTA: 'a@b.com', ADMIN_SIFRE: 'sifre', ADMIN_SIFRE_SIFIRLA: '1',
    });
    expect(a.db).toEqual({ host: 'mysql', port: 3307, adi: 'x', kullanici: 'u', sifre: 'p' });
    expect(a.jwtSure).toBe('1h');
    expect(a.admin).toEqual({ eposta: 'a@b.com', sifre: 'sifre', sifirla: true });
    expect(ayarlariOku({ ...temel, ADMIN_SIFRE_SIFIRLA: 'true' }).admin.sifirla).toBe(false);
  });

  describe('güvenlik ayarları', () => {
    test('üretimde 32 karakterden kısa JWT_GIZLI hata verir', () => {
      expect(() => ayarlariOku({ ...temel, NODE_ENV: 'production' })).toThrow('JWT_GIZLI üretimde en az 32 karakter olmalı');
    });

    test('üretimde 32 karakter kabul edilir', () => {
      expect(ayarlariOku({ ...temel, NODE_ENV: 'production', JWT_GIZLI: 'x'.repeat(32) }).nodeEnv).toBe('production');
    });

    test('geliştirmede kısa JWT_GIZLI kabul edilir', () => {
      expect(ayarlariOku({ ...temel, NODE_ENV: 'development' }).jwtGizli).toBe('s');
    });

    test('NODE_ENV büyük/küçük harfe duyarsız üretim sayılır', () => {
      expect(() => ayarlariOku({ ...temel, NODE_ENV: 'Production' })).toThrow('JWT_GIZLI üretimde en az 32 karakter olmalı');
      expect(() => ayarlariOku({ ...temel, NODE_ENV: 'PRODUCTION' })).toThrow('JWT_GIZLI üretimde');
    });

    test('GUVENILIR_VEKIL=true güvensiz olduğundan reddedilir', () => {
      for (const deger of ['true', 'TRUE', ' True ']) {
        expect(() => ayarlariOku({ ...temel, GUVENILIR_VEKIL: deger })).toThrow(/GUVENILIR_VEKIL=true güvenli değil/);
      }
    });

    test('GUVENILIR_VEKIL türleri: boolean, sayı ve metin', () => {
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: 'false' }).guvenilirVekil).toBe(false);
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: '2' }).guvenilirVekil).toBe(2);
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: '1' }).guvenilirVekil).toBe(1);
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: '10.0.0.0/8' }).guvenilirVekil).toBe('10.0.0.0/8');
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: 'loopback' }).guvenilirVekil).toBe('loopback');
      expect(ayarlariOku(temel).guvenilirVekil).toBeNull();
    });
  });
});
