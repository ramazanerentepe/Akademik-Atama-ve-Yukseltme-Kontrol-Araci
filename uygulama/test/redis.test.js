// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { uygulamaOlustur } from '../src/app.js';
import { sinirlariOlustur } from '../src/middleware/sinirlar.js';
import { redisSinirDeposu } from '../src/middleware/redisSinirDeposu.js';
import { hataYakalayici } from '../src/middleware/hata.js';
import { adminBaslat } from '../src/services/adminBaslatmaService.js';
import { adminOnbellekliRepository } from '../src/repositories/adminOnbellekliRepository.js';
import { adminOturumOnbellegiRepository } from '../src/repositories/adminOturumOnbellegiRepository.js';
import { redisIstemcisiOlustur } from '../src/config/redis.js';
import { ayarlariOku, redisSifresiniSil } from '../src/config/ayarlar.js';
import { seedDepolar } from './yardimcilar/seedDepolar.js';
import { sahteRedis } from './yardimcilar/sahteRedis.js';

const ayarlar = { jwtGizli: 'test-gizli', jwtSure: '8h' };
const SIFRE = 'ilk-sifre-2026';
const YENI_SIFRE = 'yeni-sifre-2027';
const KISA = { pencereMs: 60_000, enFazla: 2 };

/** @param {number} id @param {string} eposta @param {number} sv */
const tokenUret = (id, eposta, sv) => jwt.sign({ sub: id, eposta, sv }, ayarlar.jwtGizli, { algorithm: 'HS256' });
const ali = () => `Bearer ${tokenUret(1, 'ali@x.com', 0)}`;

/** @type {ReturnType<typeof sahteRedis>} */
let redis;
/** @type {any} */
let depo;
/** @type {import('vitest').MockInstance} */
let hataLogu;

beforeEach(async () => {
  redis = sahteRedis();
  depo = seedDepolar({
    adminler: [
      { id: 1, adSoyad: 'Ali', eposta: 'ali@x.com', sifreHash: await bcrypt.hash(SIFRE, 4), aktif: true, oturumSurumu: 0 },
      { id: 2, adSoyad: 'Veli', eposta: 'veli@x.com', sifreHash: await bcrypt.hash(SIFRE, 4), aktif: true, oturumSurumu: 0 },
    ],
  });
  hataLogu = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

const yeniUygulama = (/** @type {any} */ ek = {}) => uygulamaOlustur({ depolar: depo, ayarlar, redis, ...ek });
const yonetimGet = (/** @type {any} */ app) => request(app).get('/api/admin/kural-seti').set('Authorization', ali());
const patch = (/** @type {any} */ app, /** @type {string} */ yol, /** @type {any} */ govde) =>
  request(app).patch(yol).set('Authorization', ali()).send(govde);
const ilkSecenek = (/** @type {any} */ ks) => ks.faaliyetTurleri.flatMap((/** @type {any} */ t) => t.secenekler)[0];

describe('kural seti önbelleği', () => {
  test('ilk istek MISS, ikincisi HIT; veritabanı bir kez okunur; TTL 10 dk', async () => {
    const satirlari = vi.spyOn(depo.kuralSeti, 'satirlari');
    const app = yeniUygulama();
    const bir = await request(app).get('/api/kural-seti');
    expect(bir.status).toBe(200);
    expect(bir.headers['x-onbellek']).toBe('MISS');
    expect(redis.anahtarlar()).toContain('kural-seti:v1');
    expect(redis.ttlMs('kural-seti:v1')).toBe(600_000);
    const iki = await request(app).get('/api/kural-seti');
    expect(iki.headers['x-onbellek']).toBe('HIT');
    expect(iki.body).toEqual(bir.body);
    expect(satirlari).toHaveBeenCalledTimes(1);
  });

  test('TTL dolunca yeniden MISS olur', async () => {
    const app = yeniUygulama();
    await request(app).get('/api/kural-seti');
    redis.ilerlet(599_000);
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('HIT');
    redis.ilerlet(2_000);
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('MISS');
  });

  test('Redis yoksa KAPALI, yine veritabanından sunulur', async () => {
    const res = await request(uygulamaOlustur({ depolar: depo, ayarlar })).get('/api/kural-seti');
    expect(res.status).toBe(200);
    expect(res.headers['x-onbellek']).toBe('KAPALI');
  });

  test('Redis hatasında 200 ve KAPALI: veritabanına düşülür, hata loglanır', async () => {
    const app = yeniUygulama();
    redis.kes();
    const res = await request(app).get('/api/kural-seti');
    expect(res.status).toBe(200);
    expect(res.headers['x-onbellek']).toBe('KAPALI');
    expect(res.body.faaliyetTurleri.length).toBeGreaterThan(0);
    expect(hataLogu).toHaveBeenCalled();
    redis.baglat();
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('MISS');
  });

  test('bozuk önbellek içeriği KAPALI ile veritabanından döner', async () => {
    const app = yeniUygulama();
    await redis.set('kural-seti:v1', '{bozuk');
    const res = await request(app).get('/api/kural-seti');
    expect(res.status).toBe(200);
    expect(res.headers['x-onbellek']).toBe('KAPALI');
  });

  test('admin kural seti ucu önbelleği kullanmaz ve önbelleğe yazmaz', async () => {
    const app = yeniUygulama();
    const res = await yonetimGet(app);
    expect(res.status).toBe(200);
    expect(res.headers['x-onbellek']).toBeUndefined();
    expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
    await redis.set('kural-seti:v1', JSON.stringify({ sahte: true }));
    expect((await yonetimGet(app)).body.sahte).toBeUndefined();
  });

  describe('her admin yazması önbelleği siler (commit sonrası)', () => {
    /** @param {any} app */
    async function isit(app) {
      await request(app).get('/api/kural-seti');
      expect(redis.anahtarlar()).toContain('kural-seti:v1');
      return (await yonetimGet(app)).body;
    }

    test('puan seçeneği: sonraki istek MISS ve yeni değeri döner', async () => {
      const app = yeniUygulama();
      const secenek = ilkSecenek(await isit(app));
      expect((await patch(app, `/api/admin/puan-secenekleri/${secenek.id}`, { puan: secenek.puan + 1 })).status).toBe(200);
      expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
      const res = await request(app).get('/api/kural-seti');
      expect(res.headers['x-onbellek']).toBe('MISS');
      const guncel = res.body.faaliyetTurleri.flatMap((/** @type {any} */ t) => t.secenekler).find((/** @type {any} */ s) => s.id === secenek.id);
      expect(guncel.puan).toBe(secenek.puan + 1);
    });

    test('faaliyet türü', async () => {
      const app = yeniUygulama();
      const ks = await isit(app);
      expect((await patch(app, `/api/admin/faaliyet-turleri/${ks.faaliyetTurleri[0].id}`, { aciklama: 'Yeni açıklama' })).status).toBe(200);
      expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
    });

    test('Ek-1 yazar çarpanları', async () => {
      const app = yeniUygulama();
      const ks = await isit(app);
      const satirlar = ks.yazarCarpanlari.map((/** @type {any} */ c) => ({
        yazarSayisiMin: c.yazarSayisiMin, yazarSayisiMax: c.yazarSayisiMax, ilkIsim: c.ilkIsim, digerleri: c.digerleri,
      }));
      const res = await request(app).put('/api/admin/yazar-carpanlari').set('Authorization', ali()).send(satirlar);
      expect(res.status).toBe(200);
      expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
    });

    test('tavan', async () => {
      const app = yeniUygulama();
      const ks = await isit(app);
      const tavan = ks.tavanlar.find((/** @type {any} */ x) => x.parametreler.ustSinir === 20);
      expect((await patch(app, `/api/admin/tavanlar/${tavan.id}`, { parametreler: { ustSinir: 25 } })).status).toBe(200);
      expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
    });

    test('koşul', async () => {
      const app = yeniUygulama();
      const ks = await isit(app);
      const kosul = ks.kosullar.find((/** @type {any} */ k) => k.kadro === 'DOCENT' && k.temelAlan === 'MUH' && k.tip === 'MIN_PUAN');
      expect((await patch(app, `/api/admin/kosullar/${kosul.id}`, { parametreler: { esik: 120 } })).status).toBe(200);
      expect(redis.anahtarlar()).not.toContain('kural-seti:v1');
    });

    test('başarısız yazma önbelleği silmez', async () => {
      const app = yeniUygulama();
      await isit(app);
      expect((await patch(app, '/api/admin/puan-secenekleri/999999', { puan: 1 })).status).toBe(404);
      expect(redis.anahtarlar()).toContain('kural-seti:v1');
    });

    test('silme commit sonrasında yapılır', async () => {
      /** @type {string[]} */
      const sira = [];
      const asil = depo.islem.bind(depo);
      // Uygulama depoları kurulurken kopyalar; bu yüzden izleme uygulamadan önce takılır.
      vi.spyOn(depo, 'islem').mockImplementation(async (/** @type {any} */ fn) => {
        const sonuc = await asil(fn);
        sira.push('commit');
        return sonuc;
      });
      const app = yeniUygulama();
      const secenek = ilkSecenek(await isit(app));
      const del = redis.del.bind(redis);
      redis.del = async (k) => {
        sira.push('del');
        return del(k);
      };
      await patch(app, `/api/admin/puan-secenekleri/${secenek.id}`, { puan: secenek.puan + 1 });
      expect(sira).toEqual(['commit', 'del']);
    });

    test('Redis kesikken yazma yine başarılı olur (silme hatası loglanır)', async () => {
      const secenek = ilkSecenek(await isit(yeniUygulama()));
      redis.kes();
      // Yazma sınırlayıcısı Redis'e bağlıysa 503 verir (aşağıda denenir); burada yalnızca servisin
      // önbellek silme hatasını yuttuğu denenir.
      const sinirsiz = yeniUygulama({ sinirDeposu: () => undefined });
      const res = await patch(sinirsiz, `/api/admin/puan-secenekleri/${secenek.id}`, { puan: 77 });
      expect(res.status).toBe(200);
      expect(hataLogu).toHaveBeenCalled();
    });
  });
});

describe('admin oturum doğrulama önbelleği', () => {
  const giris = (/** @type {any} */ app, /** @type {string} */ eposta, /** @type {string} */ sifre) =>
    request(app).post('/api/admin/giris').send({ eposta, sifre });
  const ben = (/** @type {any} */ app, /** @type {string} */ yetki) => request(app).get('/api/admin/ben').set('Authorization', yetki);

  test('doğrulama önbelleğe yazılır (60 sn), ikinci istek veritabanına gitmez', async () => {
    const app = yeniUygulama();
    const idIleBul = vi.spyOn(depo.admin, 'idIleBul');
    expect((await ben(app, ali())).status).toBe(200);
    expect(redis.anahtarlar()).toContain('admin:1');
    expect(redis.ttlMs('admin:1')).toBe(60_000);
    const kayit = JSON.parse(/** @type {string} */ (await redis.get('admin:1')));
    expect(kayit).toEqual({ id: 1, eposta: 'ali@x.com', aktif: true, oturumSurumu: 0 });
    expect((await ben(app, ali())).status).toBe(200);
    expect(idIleBul).toHaveBeenCalledTimes(1);
  });

  test('şifre değişince anahtar silinir ve eski token hemen 401 olur', async () => {
    const app = yeniUygulama();
    const eski = ali();
    expect((await ben(app, eski)).status).toBe(200);
    expect(redis.anahtarlar()).toContain('admin:1');
    const res = await request(app).post('/api/admin/sifre').set('Authorization', eski).send({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
    expect(res.status).toBe(200);
    expect(redis.anahtarlar()).not.toContain('admin:1');
    expect((await ben(app, eski)).status).toBe(401);
    expect((await ben(app, `Bearer ${res.body.token}`)).status).toBe(200);
  });

  test('pasifleştirme anahtarı siler: pasif adminin token\'ı hemen 401; etkinleştirince anahtar yine silinir', async () => {
    const app = yeniUygulama();
    const veli = `Bearer ${tokenUret(2, 'veli@x.com', 0)}`;
    expect((await ben(app, veli)).status).toBe(200);
    expect(redis.anahtarlar()).toContain('admin:2');
    expect((await patch(app, '/api/admin/adminler/2', { aktif: false })).status).toBe(200);
    expect(redis.anahtarlar()).not.toContain('admin:2');
    expect((await ben(app, veli)).status).toBe(401);
    expect((await patch(app, '/api/admin/adminler/2', { aktif: true })).status).toBe(200);
    expect(redis.anahtarlar()).not.toContain('admin:2');
    const yeni = await giris(app, 'veli@x.com', SIFRE);
    expect(yeni.status).toBe(200);
    expect((await ben(app, `Bearer ${yeni.body.token}`)).status).toBe(200);
  });

  test('ADMIN_SIFRE_SIFIRLA yolu (adminBaslat) anahtarı siler', async () => {
    const onbellekli = adminOnbellekliRepository(depo.admin, adminOturumOnbellegiRepository(redis));
    await onbellekli.idIleBul(1);
    expect(redis.anahtarlar()).toContain('admin:1');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await adminBaslat({ admin: onbellekli }, { eposta: 'ali@x.com', sifre: 'sifirlanan-sifre-2028', sifirla: true })).toBe('sifirlandi');
    expect(redis.anahtarlar()).not.toContain('admin:1');
    expect((await depo.admin.idIleBul(1)).oturumSurumu).toBe(1);
  });

  test('Redis hatasında veritabanına düşülür ve doğrulama sürer', async () => {
    const app = yeniUygulama();
    redis.kes();
    expect((await ben(app, ali())).status).toBe(200);
    expect(hataLogu).toHaveBeenCalled();
  });

  test('bozuk önbellek içeriği veritabanına düşer', async () => {
    const app = yeniUygulama();
    await redis.set('admin:1', 'bozuk{');
    expect((await ben(app, ali())).status).toBe(200);
    expect(JSON.parse(/** @type {string} */ (await redis.get('admin:1'))).id).toBe(1);
  });

  test('olmayan admin önbelleğe yazılmaz ve 401 verir', async () => {
    const app = yeniUygulama();
    expect((await ben(app, `Bearer ${tokenUret(99, 'yok@x.com', 0)}`)).status).toBe(401);
    expect(redis.anahtarlar()).not.toContain('admin:99');
  });
});

describe('deneme sınırları Redis deposunda', () => {
  const giris = (/** @type {any} */ app, /** @type {string} */ sifre = 'yanlis') =>
    request(app).post('/api/admin/giris').send({ eposta: 'ali@x.com', sifre });

  test('giriş sayacı ayrı önekle Redis\'te tutulur ve sınır aşılınca 429', async () => {
    const app = yeniUygulama({ sinirlar: { giris: KISA } });
    expect((await giris(app)).status).toBe(401);
    expect((await giris(app)).status).toBe(401);
    expect(redis.anahtarlar().some((k) => k.startsWith('sinir:giris:'))).toBe(true);
    const res = await giris(app);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ hata: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
  });

  test('sayaç uygulama yeniden oluşturulunca (yeniden başlatma) korunur', async () => {
    const bir = yeniUygulama({ sinirlar: { giris: KISA } });
    await giris(bir);
    await giris(bir);
    const yeniden = yeniUygulama({ sinirlar: { giris: KISA } });
    expect((await giris(yeniden)).status).toBe(429);
  });

  test('bellek deposunda sayaç yeniden oluşturmada korunmaz (karşılaştırma)', async () => {
    const bir = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { giris: KISA } });
    await giris(bir);
    await giris(bir);
    const yeniden = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { giris: KISA } });
    expect((await giris(yeniden)).status).toBe(401);
  });

  test('pencere dolunca sayaç sıfırlanır', async () => {
    const app = yeniUygulama({ sinirlar: { giris: KISA } });
    await giris(app);
    await giris(app);
    expect((await giris(app)).status).toBe(429);
    redis.ilerlet(61_000);
    expect((await giris(app)).status).toBe(401);
  });

  test('başarılı girişler sayılmaz (decrement Redis\'te çalışır)', async () => {
    const app = yeniUygulama({ sinirlar: { giris: KISA } });
    for (let i = 0; i < 4; i++) expect((await giris(app, SIFRE)).status).toBe(200);
    expect((await giris(app)).status).toBe(401);
    expect((await giris(app)).status).toBe(401);
    expect((await giris(app)).status).toBe(429);
  });

  test('şifre sınırı admin kimliği başına ve ayrı önekle sayılır', async () => {
    const app = yeniUygulama({ sinirlar: { sifre: KISA } });
    const dene = () => request(app).post('/api/admin/sifre').set('Authorization', ali()).send({ mevcutSifre: 'yanlis-sifre-1', yeniSifre: YENI_SIFRE });
    expect((await dene()).status).toBe(400);
    expect((await dene()).status).toBe(400);
    expect((await dene()).status).toBe(429);
    expect(redis.anahtarlar()).toContain('sinir:sifre:admin:1');
  });

  test('yazma sınırı ayrı önekle sayılır; okumalar sayılmaz', async () => {
    const app = yeniUygulama({ sinirlar: { yazma: KISA } });
    await yonetimGet(app);
    expect(redis.anahtarlar().some((k) => k.startsWith('sinir:yazma:'))).toBe(false);
    expect((await patch(app, '/api/admin/faaliyet-turleri/999999', { aktif: false })).status).toBe(404);
    expect((await patch(app, '/api/admin/faaliyet-turleri/999999', { aktif: false })).status).toBe(404);
    expect((await patch(app, '/api/admin/faaliyet-turleri/999999', { aktif: false })).status).toBe(429);
    expect(redis.anahtarlar().some((k) => k.startsWith('sinir:yazma:'))).toBe(true);
  });

  test('Redis betik önbelleğini kaybederse (yeniden başlatma) sayma kesintisiz sürer', async () => {
    const app = yeniUygulama({ sinirlar: { giris: KISA } });
    expect((await giris(app)).status).toBe(401);
    redis.sifirla();
    expect((await giris(app)).status).toBe(401);
    expect((await giris(app)).status).toBe(401);
    expect((await giris(app)).status).toBe(429);
  });

  describe('Redis kesintisi: fail-closed 503', () => {
    const HIZMET_YOK = { hata: 'Hizmet geçici olarak kullanılamıyor' };

    test('giriş 503 verir; Redis dönünce normale döner', async () => {
      const app = yeniUygulama();
      redis.kes();
      const res = await giris(app, SIFRE);
      expect(res.status).toBe(503);
      expect(res.body).toEqual(HIZMET_YOK);
      redis.baglat();
      expect((await giris(app, SIFRE)).status).toBe(200);
    });

    test('şifre ucu 503 verir', async () => {
      const app = yeniUygulama();
      redis.kes();
      const res = await request(app).post('/api/admin/sifre').set('Authorization', ali()).send({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
      expect(res.status).toBe(503);
      expect(res.body).toEqual(HIZMET_YOK);
    });

    test('sinirlariOlustur: her sınırlayıcı kendi başına depo hatasında 503 verir', async () => {
      const siniri = sinirlariOlustur({}, { depoFabrikasi: redisSinirDeposu(redis) });
      const ekspres = express();
      ekspres.use((req, res, next) => {
        /** @type {any} */ (req).admin = { id: 1 };
        next();
      });
      ekspres.post('/giris', siniri.giris, (req, res) => res.json({}));
      ekspres.post('/sifre', siniri.sifre, (req, res) => res.json({}));
      ekspres.post('/yazma', siniri.yazma, (req, res) => res.json({}));
      ekspres.use(hataYakalayici);
      expect((await request(ekspres).post('/sifre')).status).toBe(200);
      redis.kes();
      for (const yol of ['/giris', '/sifre', '/yazma']) {
        const res = await request(ekspres).post(yol);
        expect(res.status).toBe(503);
        expect(res.body).toEqual(HIZMET_YOK);
      }
    });

    test('yazma ucu 503 verir, okuma ve herkese açık uçlar sürer', async () => {
      const app = yeniUygulama();
      await request(app).get('/api/kural-seti');
      const eski = ali();
      redis.kes();
      const yaz = await request(app).patch('/api/admin/faaliyet-turleri/1').set('Authorization', eski).send({ aktif: false });
      expect(yaz.status).toBe(503);
      expect(yaz.body).toEqual(HIZMET_YOK);
      const kural = await request(app).get('/api/kural-seti');
      expect(kural.status).toBe(200);
      expect(kural.headers['x-onbellek']).toBe('KAPALI');
      expect((await request(app).get('/api/admin/ben').set('Authorization', eski)).status).toBe(200);
    });

    test('503 yanıtı ayrıntı sızdırmaz', async () => {
      const app = yeniUygulama();
      redis.kes();
      const metin = JSON.stringify((await giris(app)).body);
      expect(metin).not.toMatch(/redis|Client|closed|sinir:/i);
    });
  });

  test('sinirlariOlustur: depo fabrikası öneklerle çağrılır', () => {
    /** @type {string[]} */
    const oneker = [];
    sinirlariOlustur({}, { depoFabrikasi: (onek) => (oneker.push(onek), undefined) });
    expect(oneker).toEqual(['giris', 'yazma', 'sifre']);
  });
});

describe('hazırlık denetimi', () => {
  test('/api/saglik DB ve Redis\'e bakmaz', async () => {
    const ping = vi.spyOn(redis, 'ping');
    const dbPing = vi.fn();
    const app = yeniUygulama({ depolar: { ...depo, ping: dbPing } });
    redis.kes();
    const res = await request(app).get('/api/saglik');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok' });
    expect(ping).not.toHaveBeenCalled();
    expect(dbPing).not.toHaveBeenCalled();
  });

  test('/api/saglik/hazir: ikisi de ayakta 200', async () => {
    const app = yeniUygulama({ depolar: { ...depo, ping: async () => {} } });
    const res = await request(app).get('/api/saglik/hazir');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok', db: 'ok', redis: 'ok' });
  });

  test('Redis kesik: 200 ve redis hata (uygulama kısıtlı sürer)', async () => {
    const app = yeniUygulama({ depolar: { ...depo, ping: async () => {} } });
    redis.kes();
    const res = await request(app).get('/api/saglik/hazir');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok', db: 'ok', redis: 'hata' });
  });

  test('veritabanı kesik: 503, ayrıntı yok', async () => {
    const app = yeniUygulama({ depolar: { ...depo, ping: async () => { throw new Error('baglanti: gizli-ayrinti'); } } });
    const res = await request(app).get('/api/saglik/hazir');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ durum: 'hazir degil', db: 'hata', redis: 'ok' });
  });

  test('Redis ve DB denetimi yoksa kapali bildirilir', async () => {
    const res = await request(uygulamaOlustur({ depolar: {}, ayarlar })).get('/api/saglik/hazir');
    expect(res.body).toEqual({ durum: 'ok', db: 'kapali', redis: 'kapali' });
  });
});

describe('Redis ayarları ve istemci', () => {
  const temel = { JWT_GIZLI: 's', DB_KULLANICI: 'u', DB_SIFRE: 'p' };

  test('ayarlariOku: REDIS_HOST, REDIS_PORT, REDIS_SIFRE', () => {
    expect(ayarlariOku({ ...temel, REDIS_HOST: 'redis', REDIS_PORT: '6380', REDIS_SIFRE: 'x' }).redis).toEqual({ host: 'redis', port: 6380, sifre: 'x' });
    expect(ayarlariOku({ ...temel, REDIS_SIFRE: '' }).redis.sifre).toBeUndefined();
  });

  test('redisSifresiniSil ortamdan ve ayarlardan siler', () => {
    const env = { ...temel, REDIS_SIFRE: 'gizli' };
    const a = ayarlariOku(env);
    redisSifresiniSil(a, env);
    expect(a.redis.sifre).toBeUndefined();
    expect(/** @type {any} */ (env).REDIS_SIFRE).toBeUndefined();
  });

  test('istemci hata olayında şifreyi loglamaz', () => {
    const log = vi.fn();
    const istemci = redisIstemcisiOlustur({ host: '127.0.0.1', port: 1, sifre: 'cok-gizli-sifre' }, { log });
    istemci.emit('error', Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1'), { code: 'ECONNREFUSED' }));
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toContain('ECONNREFUSED');
    expect(log.mock.calls[0][0]).not.toContain('cok-gizli-sifre');
  });

  test('açılışta bağlantı kurulamazsa süre dolunca vazgeçer', async () => {
    const istemci = redisIstemcisiOlustur({ host: '127.0.0.1', port: 1 }, { baslangicSureMs: 300, log: () => {} });
    await expect(istemci.connect()).rejects.toThrow(/bağlanılamadı/);
  }, 10_000);
});
