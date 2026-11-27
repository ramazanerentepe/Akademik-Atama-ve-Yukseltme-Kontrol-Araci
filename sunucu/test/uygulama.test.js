// @ts-check
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import request from 'supertest';
import { z } from 'zod';
import { uygulamaOlustur } from '../src/uygulama.js';
import { ayarlariOku } from '../src/ayarlar.js';
import { bellekDepo } from '../src/depo/bellekDepo.js';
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

describe('statik arayüz sunumu', () => {
  /** @type {string} */
  let klasor;

  beforeAll(() => {
    klasor = mkdtempSync(path.join(os.tmpdir(), 'statik-'));
    mkdirSync(path.join(klasor, 'assets'));
    writeFileSync(path.join(klasor, 'index.html'), '<!doctype html><title>arayuz</title>');
    writeFileSync(path.join(klasor, 'assets', 'a.js'), 'console.log(1);');
  });

  afterAll(() => rmSync(klasor, { recursive: true, force: true }));

  const olustur = () => uygulamaOlustur({ depo: {}, ayarlar, statikKlasor: klasor });

  test('/ index.html döner ve önbelleğe alınmaz', async () => {
    const res = await request(olustur()).get('/').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('arayuz');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  test('/index.html de no-cache ile döner', async () => {
    const res = await request(olustur()).get('/index.html').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  test('istemci yolu (/hesapla) index.html döner', async () => {
    const res = await request(olustur()).get('/hesapla').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('arayuz');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  test('/assets/a.js immutable başlığıyla döner', async () => {
    const res = await request(olustur()).get('/assets/a.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1);');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  test('olmayan /assets dosyası index.html ile örtülmez', async () => {
    const res = await request(olustur()).get('/assets/yok.js').set('Accept', '*/*');
    expect(res.status).toBe(404);
  });

  test('/api/yok 404 JSON döner', async () => {
    const res = await request(olustur()).get('/api/yok').set('Accept', 'text/html');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ hata: 'Bulunamadı' });
  });

  test('/api/saglik etkilenmez', async () => {
    const res = await request(olustur()).get('/api/saglik');
    expect(res.body).toEqual({ durum: 'ok' });
  });

  test('/api/kural-seti statik sunumdan etkilenmez', async () => {
    const depo = bellekDepo({
      kuralSeti: {
        id: 1, ad: 'Deneme', versiyon: 'v1',
        yururlukTarihi: new Date('2027-04-01T00:00:00.000Z'),
        guncellenmeTarihi: new Date('2026-11-25T14:32:00.000Z'),
      },
      kategoriler: [], faaliyetTurleri: [], yazarCarpanlari: [], tavanlar: [], kosullar: [], baslicaEserKurallari: [],
    });
    const res = await request(uygulamaOlustur({ depo, ayarlar, statikKlasor: klasor })).get('/api/kural-seti').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.ad).toBe('Deneme');
  });

  test('GET dışındaki istekler index.html ile karşılanmaz', async () => {
    const res = await request(olustur()).post('/hesapla').send({});
    expect(res.status).not.toBe(200);
  });

  test('statikKlasor verilmezse arayüz sunulmaz', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/hesapla').set('Accept', 'text/html');
    expect(res.status).toBe(404);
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
    expect(a).toEqual({
      port: 3001,
      databaseUrl: 'mysql://x',
      jwtGizli: 's',
      jwtSure: '8h',
      statikKlasor: null,
      nodeEnv: 'development',
      https: false,
      tlsSertifika: null,
      tlsAnahtar: null,
      httpsPort: 8443,
      httpPort: 8080,
      guvenilirVekil: null,
    });
  });

  test('STATIK_KLASOR ortamdan okunur', () => {
    const a = ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's', STATIK_KLASOR: '/app/ui' });
    expect(a.statikKlasor).toBe('/app/ui');
  });

  test('SUNUCU_PORT ve JWT_SURE ortamdan okunur; genel PORT yok sayılır', () => {
    const a = ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's', SUNUCU_PORT: '4000', PORT: '5173', JWT_SURE: '1h' });
    expect(a.port).toBe(4000);
    expect(a.jwtSure).toBe('1h');
    expect(ayarlariOku({ DATABASE_URL: 'mysql://x', JWT_GIZLI: 's', PORT: '5173' }).port).toBe(3001);
  });

  describe('güvenlik ayarları', () => {
    const temel = { DATABASE_URL: 'mysql://x', JWT_GIZLI: 's' };

    test('üretimde 32 karakterden kısa JWT_GIZLI hata verir', () => {
      expect(() => ayarlariOku({ ...temel, NODE_ENV: 'production' })).toThrow('JWT_GIZLI üretimde en az 32 karakter olmalı');
    });

    test('üretimde 32 karakter kabul edilir', () => {
      const a = ayarlariOku({ ...temel, NODE_ENV: 'production', JWT_GIZLI: 'x'.repeat(32) });
      expect(a.nodeEnv).toBe('production');
    });

    test('geliştirmede kısa JWT_GIZLI kabul edilir', () => {
      expect(ayarlariOku({ ...temel, NODE_ENV: 'development' }).jwtGizli).toBe('s');
    });

    test('https HTTPS=1 ya da sertifika ve anahtar ile açılır', () => {
      expect(ayarlariOku({ ...temel, HTTPS: '1' }).https).toBe(true);
      const a = ayarlariOku({ ...temel, TLS_SERTIFIKA: '/s.pem', TLS_ANAHTAR: '/a.pem' });
      expect(a.https).toBe(true);
      expect(a.tlsSertifika).toBe('/s.pem');
      expect(a.tlsAnahtar).toBe('/a.pem');
      expect(ayarlariOku({ ...temel, HTTPS: '0' }).https).toBe(false);
    });

    test('yalnızca biri verilen TLS yolu hata verir (HTTPS=1 ile de)', () => {
      const ileti = 'TLS_SERTIFIKA ve TLS_ANAHTAR birlikte verilmeli';
      expect(() => ayarlariOku({ ...temel, TLS_SERTIFIKA: '/s.pem' })).toThrow(ileti);
      expect(() => ayarlariOku({ ...temel, TLS_ANAHTAR: '/a.pem' })).toThrow(ileti);
      expect(() => ayarlariOku({ ...temel, HTTPS: '1', TLS_SERTIFIKA: '/s.pem' })).toThrow(ileti);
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
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: '10.0.0.0/8' }).guvenilirVekil).toBe('10.0.0.0/8');
      expect(ayarlariOku(temel).guvenilirVekil).toBeNull();
    });

    test('portlar ve güvenilir vekil okunur', () => {
      const a = ayarlariOku({ ...temel, HTTPS_PORT: '443', HTTP_PORT: '80', GUVENILIR_VEKIL: '1' });
      expect(a.httpsPort).toBe(443);
      expect(a.httpPort).toBe(80);
      expect(a.guvenilirVekil).toBe(1);
      expect(ayarlariOku({ ...temel, GUVENILIR_VEKIL: 'loopback' }).guvenilirVekil).toBe('loopback');
    });
  });
});
