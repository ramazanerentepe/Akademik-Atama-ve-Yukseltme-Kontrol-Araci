// @ts-check
import { beforeAll, describe, expect, test } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { uygulamaOlustur } from '../src/uygulama.js';
import { bellekDepo } from '../src/depo/bellekDepo.js';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' };

// helmet direktifleri boşluksuz ";" ile birleştirir; anlam aynıdır.
const CSP = (
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
  "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; " +
  "form-action 'self'; object-src 'none'"
).replace(/; /g, ';');

describe('güvenlik başlıkları', () => {
  test('CSP birebir beklenen değerdir', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/api/saglik');
    expect(res.headers['content-security-policy']).toBe(CSP);
  });

  test('https açıkken CSP upgrade-insecure-requests da içerir', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar: { ...ayarlar, https: true } })).get('/api/saglik');
    expect(res.headers['content-security-policy']).toBe(`${CSP};upgrade-insecure-requests`);
  });

  test('diğer güvenlik başlıkları', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar })).get('/api/saglik');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  test('https kapalıyken HSTS gönderilmez', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar: { ...ayarlar, https: false } })).get('/api/saglik');
    expect(res.headers['strict-transport-security']).toBeUndefined();
  });

  test('https açıkken HSTS gönderilir', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar: { ...ayarlar, https: true } })).get('/api/saglik');
    expect(res.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
  });
});

describe('gövde boyutu', () => {
  test('100kb üstü JSON gövde 413', async () => {
    const res = await request(uygulamaOlustur({ depo: {}, ayarlar }))
      .post('/api/admin/giris')
      .send({ eposta: 'a@x.com', sifre: 'x'.repeat(150 * 1024) });
    expect(res.status).toBe(413);
  });
});

describe('deneme sınırları', () => {
  /** @type {any} */
  let depo;
  const YETKI = () => `Bearer ${jwt.sign({ sub: 1, eposta: 'admin@x.com', sv: 0 }, ayarlar.jwtGizli, { algorithm: 'HS256' })}`;

  beforeAll(async () => {
    const sifreHash = await bcrypt.hash('dogru-sifre', 4);
    depo = bellekDepo({ adminler: [{ id: 1, adSoyad: 'A', eposta: 'admin@x.com', sifreHash, aktif: true }] });
  });

  const giris = (/** @type {any} */ app, /** @type {string} */ sifre) =>
    request(app).post('/api/admin/giris').send({ eposta: 'admin@x.com', sifre });

  test('giriş: sınır aşılınca 429 ve Türkçe ileti', async () => {
    const app = uygulamaOlustur({ depo, ayarlar, sinirlar: { giris: { pencereMs: 60000, enFazla: 2 } } });
    expect((await giris(app, 'yanlis')).status).toBe(401);
    expect((await giris(app, 'yanlis')).status).toBe(401);
    const res = await giris(app, 'yanlis');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ hata: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
    expect(res.headers['ratelimit'] ?? res.headers['ratelimit-policy']).toBeDefined();
    expect(res.headers['x-ratelimit-limit']).toBeUndefined();
  });

  test('giriş: başarılı girişler sayılmaz', async () => {
    const app = uygulamaOlustur({ depo, ayarlar, sinirlar: { giris: { pencereMs: 60000, enFazla: 2 } } });
    for (let i = 0; i < 4; i++) expect((await giris(app, 'dogru-sifre')).status).toBe(200);
    expect((await giris(app, 'yanlis')).status).toBe(401);
    expect((await giris(app, 'yanlis')).status).toBe(401);
    expect((await giris(app, 'yanlis')).status).toBe(429);
  });

  test('her uygulama kendi sayacını kullanır', async () => {
    const sinirlar = { giris: { pencereMs: 60000, enFazla: 1 } };
    const a = uygulamaOlustur({ depo, ayarlar, sinirlar });
    const b = uygulamaOlustur({ depo, ayarlar, sinirlar });
    await giris(a, 'yanlis');
    expect((await giris(a, 'yanlis')).status).toBe(429);
    expect((await giris(b, 'yanlis')).status).toBe(401);
  });

  test('giriş: aynı IPv6 /56 alt ağındaki adresler tek sayacı paylaşır, başka alt ağ ayrıdır', async () => {
    const app = uygulamaOlustur({
      depo,
      ayarlar: { ...ayarlar, guvenilirVekil: 1 },
      sinirlar: { giris: { pencereMs: 60000, enFazla: 1 } },
    });
    const ip = (/** @type {string} */ adres) => request(app).post('/api/admin/giris').set('X-Forwarded-For', adres).send({ eposta: 'admin@x.com', sifre: 'yanlis' });
    expect((await ip('2001:db8:aa:bb00::1')).status).toBe(401);
    expect((await ip('2001:db8:aa:bb12:3456::9')).status).toBe(429);
    expect((await ip('2001:db8:aa:cc00::1')).status).toBe(401);
  });

  test('admin yazma uçları sınırlanır, okuma ve giriş etkilenmez', async () => {
    const app = uygulamaOlustur({ depo, ayarlar, sinirlar: { yazma: { pencereMs: 60000, enFazla: 1 } } });
    const yaz = () => request(app).patch('/api/admin/puan-secenekleri/1').set('Authorization', YETKI()).send({});
    expect((await yaz()).status).not.toBe(429);
    const res = await yaz();
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ hata: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' });
    for (let i = 0; i < 3; i++) {
      expect((await request(app).get('/api/admin/kural-seti').set('Authorization', YETKI())).status).not.toBe(429);
    }
    expect((await giris(app, 'dogru-sifre')).status).toBe(200);
  });
});
