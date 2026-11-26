// @ts-check
import { beforeAll, describe, expect, test } from 'vitest';
import express from 'express';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { uygulamaOlustur } from '../src/uygulama.js';
import { bellekDepo } from '../src/depo/bellekDepo.js';
import { adminKimlik } from '../src/ara-katman/adminKimlik.js';
import { hataYakalayici } from '../src/ara-katman/hata.js';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' };
const ILETI = 'E-posta veya şifre hatalı';

/** @type {any} */
let depo;

beforeAll(async () => {
  const sifreHash = await bcrypt.hash('dogru-sifre', 4);
  depo = bellekDepo({
    adminler: [
      { id: 1, adSoyad: 'Aktif Admin', eposta: 'admin@x.com', sifreHash, aktif: true },
      { id: 2, adSoyad: 'Pasif Admin', eposta: 'pasif@x.com', sifreHash, aktif: false },
    ],
  });
});

const giris = (/** @type {any} */ govde, /** @type {any} */ a = ayarlar) =>
  request(uygulamaOlustur({ depo, ayarlar: a })).post('/api/admin/giris').send(govde);

describe('POST /api/admin/giris', () => {
  test('doğru bilgilerle token döner', async () => {
    const res = await giris({ eposta: 'admin@x.com', sifre: 'dogru-sifre' });
    expect(res.status).toBe(200);
    const yuk = /** @type {any} */ (jwt.verify(res.body.token, ayarlar.jwtGizli));
    expect(yuk.sub).toBe(1);
    expect(yuk.eposta).toBe('admin@x.com');
  });

  test('e-posta büyük harfle ve boşluklu da girilebilir', async () => {
    const res = await giris({ eposta: '  ADMIN@x.com ', sifre: 'dogru-sifre' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });

  test('yanlış şifre 401', async () => {
    const res = await giris({ eposta: 'admin@x.com', sifre: 'yanlis' });
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(ILETI);
  });

  test('bilinmeyen e-posta aynı iletiyle 401', async () => {
    const res = await giris({ eposta: 'yok@x.com', sifre: 'dogru-sifre' });
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(ILETI);
  });

  test('pasif admin aynı iletiyle 401', async () => {
    const res = await giris({ eposta: 'pasif@x.com', sifre: 'dogru-sifre' });
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(ILETI);
  });

  test.each([
    [{}],
    [{ eposta: 'admin@x.com' }],
    [{ sifre: 'x' }],
    [{ eposta: 'gecersiz', sifre: 'x' }],
    [{ eposta: 'admin@x.com', sifre: '' }],
    [{ eposta: 'admin@x.com', sifre: 'a'.repeat(201) }],
    [{ eposta: ['admin@x.com'], sifre: 'x' }],
  ])('geçersiz gövde %j 400', async (govde) => {
    const res = await giris(govde);
    expect(res.status).toBe(400);
  });
});

describe('adminKimlik', () => {
  /** @param {typeof ayarlar} a */
  function korumaliUygulama(a = ayarlar) {
    const app = express();
    app.get('/korumali', adminKimlik(a), (req, res) => {
      res.json({ admin: /** @type {any} */ (req).admin });
    });
    app.use(hataYakalayici);
    return app;
  }
  const OTURUM = 'Oturum geçersiz, yeniden giriş yapın';

  test('geçerli token ile req.admin atanır', async () => {
    const { body } = await giris({ eposta: 'admin@x.com', sifre: 'dogru-sifre' });
    const res = await request(korumaliUygulama()).get('/korumali').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.admin).toEqual({ id: 1, eposta: 'admin@x.com' });
  });

  test('token olmadan 401', async () => {
    const res = await request(korumaliUygulama()).get('/korumali');
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(OTURUM);
  });

  test('Bearer olmayan şema 401', async () => {
    const res = await request(korumaliUygulama()).get('/korumali').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
  });

  test('sahte token 401', async () => {
    const sahte = jwt.sign({ sub: 1, eposta: 'admin@x.com' }, 'baska-gizli');
    const res = await request(korumaliUygulama()).get('/korumali').set('Authorization', `Bearer ${sahte}`);
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(OTURUM);
  });

  test('alg none ile imzasız token 401', async () => {
    const b64 = (/** @type {any} */ o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 1, eposta: 'admin@x.com' })}.`;
    const res = await request(korumaliUygulama()).get('/korumali').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  test('süresi dolmuş token 401', async () => {
    const eski = { ...ayarlar, jwtSure: '-1s' };
    const { body } = await giris({ eposta: 'admin@x.com', sifre: 'dogru-sifre' }, eski);
    const res = await request(korumaliUygulama()).get('/korumali').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(401);
    expect(res.body.hata).toBe(OTURUM);
  });
});
