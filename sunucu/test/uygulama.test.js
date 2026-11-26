// @ts-check
import { afterEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { uygulamaOlustur } from '../src/uygulama.js';
import { ayarlariOku } from '../src/ayarlar.js';
import { HttpHatasi, hataYakalayici } from '../src/ara-katman/hata.js';
import express from 'express';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'gizli', jwtSure: '8h' };

describe('uygulama iskeleti', () => {
  test('GET /api/saglik', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/api/saglik');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok' });
  });

  test('X-Powered-By başlığı gönderilmez', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/api/saglik');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('tanımsız /api yolu 404', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/api/yok');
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
  test('JWT_GIZLI yoksa hata fırlatır', () => {
    expect(() => ayarlariOku({ DATABASE_URL: 'mysql://x' })).toThrow('JWT_GIZLI tanımlı değil');
  });

  test('port varsayılanı 3001, jwtSure varsayılanı 8h', () => {
    const a = ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's' });
    expect(a).toEqual({ port: 3001, databaseUrl: 'mysql://x', jwtGizli: 's', jwtSure: '8h' });
  });

  test('SUNUCU_PORT ve JWT_SURE ortamdan okunur; genel PORT yok sayılır', () => {
    const a = ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's', SUNUCU_PORT: '4000', PORT: '5173', JWT_SURE: '1h' });
    expect(a.port).toBe(4000);
    expect(a.jwtSure).toBe('1h');
    expect(ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's', PORT: '5173' }).port).toBe(3001);
  });
});
