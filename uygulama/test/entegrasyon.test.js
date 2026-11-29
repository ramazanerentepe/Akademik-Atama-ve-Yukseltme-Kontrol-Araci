// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Gerçek MySQL'e karşı repository ve uygulama testi. DB_TEST_HOST (ve DB_TEST_KULLANICI,
// DB_TEST_SIFRE; isteğe bağlı DB_TEST_PORT, DB_TEST_ADI) tanımlı değilse atlanır.
// Gerçek Redis testi: REDIS_TEST_HOST (isteğe bağlı REDIS_TEST_PORT, REDIS_TEST_SIFRE) yoksa atlanır;
// yalnızca kural-seti:v1, admin:* ve sinir:* anahtarlarına dokunur (FLUSHDB yapmaz).
// Veritabanı db/init dosyalarıyla kurulmuş olmalıdır; admin satırlarını testler kendisi siler.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { havuzOlustur } from '../src/config/db.js';
import { depolariOlustur } from '../src/repositories/index.js';
import { uygulamaOlustur } from '../src/app.js';
import { adminBaslat } from '../src/services/adminBaslatmaService.js';
import { kuralSetiJsonu } from '../src/services/kuralSetiDonusturucu.js';
import { redisHazirBekle, redisIstemcisiOlustur, redisKapat } from '../src/config/redis.js';
import { seedDepolar } from './yardimcilar/seedDepolar.js';
import bcrypt from 'bcryptjs';

const env = process.env;
const calistir = Boolean(env.DB_TEST_HOST && env.DB_TEST_KULLANICI && env.DB_TEST_SIFRE);
const ayarlar = { jwtGizli: 'entegrasyon-gizli', jwtSure: '8h' };

(calistir ? describe : describe.skip)('gerçek MySQL entegrasyonu', () => {
  /** @type {any} */ let havuz;
  /** @type {ReturnType<typeof depolariOlustur>} */ let depolar;

  beforeAll(async () => {
    havuz = havuzOlustur({
      host: /** @type {string} */ (env.DB_TEST_HOST),
      port: Number(env.DB_TEST_PORT) || 3306,
      adi: env.DB_TEST_ADI || 'akademik_puan',
      kullanici: /** @type {string} */ (env.DB_TEST_KULLANICI),
      sifre: /** @type {string} */ (env.DB_TEST_SIFRE),
    });
    depolar = depolariOlustur(havuz);
    await havuz.query('DELETE FROM adminler');
  });

  afterAll(async () => {
    await havuz?.query('DELETE FROM adminler');
    await havuz?.end();
  });

  test('kural seti okunur: 117 tür, tarihler ve türler sözleşme biçiminde', async () => {
    const json = kuralSetiJsonu(await depolar.kuralSeti.satirlari());
    expect(json.faaliyetTurleri).toHaveLength(117);
    expect(json.yururlukTarihi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(json.guncellenmeTarihi).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    expect(typeof json.faaliyetTurleri[0].aktif).toBe('boolean');
    expect(typeof json.faaliyetTurleri.find((/** @type {any} */ t) => t.secenekler.length).secenekler[0].puan).toBe('number');
    expect(typeof json.yazarCarpanlari[0].ilkIsim).toBe('number');
    expect(typeof json.kosullar[0].tuketir).toBe('boolean');
  });

  describe('admin', () => {
    test('oluşturma, e-posta çakışması (409), şifre güncelleme ve oturum sürümü', async () => {
      const a = await depolar.admin.olustur({ adSoyad: 'Bir', eposta: 'bir@x.com', sifreHash: 'h'.repeat(60) });
      expect(a).toMatchObject({ adSoyad: 'Bir', eposta: 'bir@x.com', aktif: true });
      expect(a.olusturmaTarihi).toBeInstanceOf(Date);
      await expect(depolar.admin.olustur({ adSoyad: 'Bir', eposta: 'bir@x.com', sifreHash: 'h'.repeat(60) })).rejects.toMatchObject({ durum: 409 });
      expect((await depolar.admin.idIleBul(a.id))?.oturumSurumu).toBe(0);
      expect(await depolar.admin.sifresiniGuncelle(a.id, 'g'.repeat(60))).toBe(1);
      expect(await depolar.admin.sifresiniGuncelle(a.id, 'k'.repeat(60))).toBe(2);
      const kimlik = await depolar.admin.kimlikBilgisi(a.id);
      expect(kimlik).toMatchObject({ sifreHash: 'k'.repeat(60), oturumSurumu: 2, aktif: true });
      await expect(depolar.admin.sifresiniGuncelle(999999, 'h'.repeat(60))).rejects.toMatchObject({ durum: 404 });
    });

    test('pasifleştirme oturum sürümünü artırır, etkinleştirme artırmaz; olmayan admin 404', async () => {
      await havuz.query('DELETE FROM adminler');
      const a = await depolar.admin.olustur({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h'.repeat(60) });
      const b = await depolar.admin.olustur({ adSoyad: 'B', eposta: 'b@x.com', sifreHash: 'h'.repeat(60) });
      expect((await depolar.admin.aktifliginiAyarla(b.id, false)).aktif).toBe(false);
      expect((await depolar.admin.idIleBul(b.id))?.oturumSurumu).toBe(1);
      expect((await depolar.admin.aktifliginiAyarla(b.id, true)).aktif).toBe(true);
      expect((await depolar.admin.idIleBul(b.id))?.oturumSurumu).toBe(1);
      await expect(depolar.admin.aktifliginiAyarla(999999, false)).rejects.toMatchObject({ durum: 404 });
      expect(a.id).not.toBe(b.id);
    });

    test('son aktif admin: iki eşzamanlı pasifleştirmeden yalnızca biri başarılı olur (FOR UPDATE)', async () => {
      await havuz.query('DELETE FROM adminler');
      const a = await depolar.admin.olustur({ adSoyad: 'A', eposta: 'a@x.com', sifreHash: 'h'.repeat(60) });
      const b = await depolar.admin.olustur({ adSoyad: 'B', eposta: 'b@x.com', sifreHash: 'h'.repeat(60) });
      const sonuclar = await Promise.allSettled([
        depolar.admin.aktifliginiAyarla(a.id, false),
        depolar.admin.aktifliginiAyarla(b.id, false),
      ]);
      expect(sonuclar.filter((s) => s.status === 'fulfilled')).toHaveLength(1);
      const red = /** @type {PromiseRejectedResult} */ (sonuclar.find((s) => s.status === 'rejected'));
      expect(red.reason).toMatchObject({ durum: 400, message: 'Son aktif admin pasifleştirilemez' });
      const aktifler = (await depolar.admin.listele()).filter((x) => x.aktif);
      expect(aktifler).toHaveLength(1);
    });

    test('adminBaslat: oluşturur, dokunmaz, sıfırlar', async () => {
      await havuz.query('DELETE FROM adminler');
      expect(await adminBaslat(depolar, { eposta: 'Yonetici@X.com', sifre: 'guclu-sifre-2026' })).toBe('olusturuldu');
      const once = await depolar.admin.epostaIleBul('yonetici@x.com');
      expect(await adminBaslat(depolar, { eposta: 'yonetici@x.com', sifre: 'baska-sifre-2026' })).toBe('mevcut');
      expect((await depolar.admin.epostaIleBul('yonetici@x.com'))?.sifreHash).toBe(once?.sifreHash);
      await havuz.query('UPDATE adminler SET aktif = 0 WHERE eposta = ?', ['yonetici@x.com']);
      expect(await adminBaslat(depolar, { eposta: 'yonetici@x.com', sifre: 'baska-sifre-2026', sifirla: true })).toBe('sifirlandi');
      const sonra = await depolar.admin.epostaIleBul('yonetici@x.com');
      expect(sonra?.aktif).toBe(true);
      expect(sonra?.oturumSurumu).toBe(1);
      expect(sonra?.sifreHash).not.toBe(once?.sifreHash);
    });
  });

  describe('katsayı güncelleme transaction', () => {
    /** @type {string} */ let token;
    /** @type {import('express').Express} */ let app;

    beforeAll(async () => {
      await havuz.query('DELETE FROM adminler');
      app = uygulamaOlustur({ depolar, ayarlar });
      await adminBaslat(depolar, { eposta: 'panel@x.com', sifre: 'panel-sifre-2026' });
      const res = await request(app).post('/api/admin/giris').send({ eposta: 'panel@x.com', sifre: 'panel-sifre-2026' });
      token = res.body.token;
    });

    const yetki = () => ['Authorization', `Bearer ${token}`];
    const yonetim = async () => (await request(app).get('/api/admin/kural-seti').set(yetki()[0], yetki()[1])).body;

    test('puan güncellemesi uygulanır ve guncellenmeTarihi ilerler', async () => {
      const once = await yonetim();
      const secenekli = once.faaliyetTurleri.find((/** @type {any} */ t) => t.secenekler.length);
      const sec = secenekli.secenekler[0];
      await new Promise((r) => setTimeout(r, 20));
      const res = await request(app).patch(`/api/admin/puan-secenekleri/${sec.id}`).set(yetki()[0], yetki()[1]).send({ puan: 77.5 });
      expect(res.status).toBe(200);
      const guncel = res.body.faaliyetTurleri.find((/** @type {any} */ t) => t.id === secenekli.id).secenekler.find((/** @type {any} */ s) => s.id === sec.id);
      expect(guncel.puan).toBe(77.5);
      expect(new Date(res.body.guncellenmeTarihi).getTime()).toBeGreaterThan(new Date(once.guncellenmeTarihi).getTime());
      await request(app).patch(`/api/admin/puan-secenekleri/${sec.id}`).set(yetki()[0], yetki()[1]).send({ puan: sec.puan });
    });

    test('kural setini bozan değişiklik 400 döner ve tamamen geri alınır', async () => {
      const once = await yonetim();
      const tavan = once.tavanlar[3];
      // Doğrulayıcıyı geçemeyen bir değişikliği doğrudan işlem içinde yaz: hata sonrası geri alma.
      await expect(
        depolar.islem(async (d) => {
          await d.kuralSeti.tavanGuncelle(tavan.id, { parametreler: { ...tavan.parametreler, donem: 'ay' } });
          await d.kuralSeti.yazarCarpanlariniDegistir([{ yazarSayisiMin: 1, yazarSayisiMax: null, ilkIsim: 1, digerleri: null }]);
          await d.kuralSeti.dokun();
          throw new Error('doğrulama başarısız');
        }),
      ).rejects.toThrow('doğrulama başarısız');
      expect(await yonetim()).toEqual(once);
    });

    test('HTTP: motoru bozan parametre değişikliği 400 ve veritabanı değişmez; Ek-1 değişimi ve geri yükleme', async () => {
      const once = await yonetim();
      const red = await request(app).put('/api/admin/yazar-carpanlari').set(yetki()[0], yetki()[1]).send([
        { yazarSayisiMin: 2, yazarSayisiMax: null, ilkIsim: 1, digerleri: 0.5 },
      ]);
      expect(red.status).toBe(400);
      expect(await yonetim()).toEqual(once);
      const ayni = once.yazarCarpanlari.map((/** @type {any} */ { id, ...k }) => k);
      const ok = await request(app).put('/api/admin/yazar-carpanlari').set(yetki()[0], yetki()[1]).send(ayni);
      expect(ok.status).toBe(200);
      expect(ok.body.yazarCarpanlari.map((/** @type {any} */ { id, ...k }) => k)).toEqual(ayni);
    });
  });
});

const redisCalistir = Boolean(env.REDIS_TEST_HOST);

(redisCalistir ? describe : describe.skip)('gerçek Redis entegrasyonu', () => {
  /** @type {ReturnType<typeof redisIstemcisiOlustur>} */ let redis;
  /** @type {any} */ let depo;
  const redisAyar = { jwtGizli: 'redis-entegrasyon', jwtSure: '8h' };
  const KISA = { pencereMs: 60_000, enFazla: 2 };

  async function temizle() {
    const anahtarlar = [];
    for (const desen of ['kural-seti:v1', 'admin:*', 'sinir:*']) {
      for await (const k of redis.scanIterator({ MATCH: desen, COUNT: 100 })) anahtarlar.push(...[k].flat());
    }
    if (anahtarlar.length) await redis.del(anahtarlar);
  }

  beforeAll(async () => {
    redis = redisIstemcisiOlustur({
      host: /** @type {string} */ (env.REDIS_TEST_HOST),
      port: Number(env.REDIS_TEST_PORT) || 6379,
      sifre: env.REDIS_TEST_SIFRE || undefined,
    });
    await redisHazirBekle(redis, { log: () => {} });
    await temizle();
    depo = seedDepolar({
      adminler: [{ id: 1, adSoyad: 'A', eposta: 'ali@x.com', sifreHash: await bcrypt.hash('ilk-sifre-2026', 4), aktif: true, oturumSurumu: 0 }],
    });
  });

  afterAll(async () => {
    await temizle();
    await redisKapat(redis);
  });

  test('kural seti önbelleği: MISS, HIT, TTL, yazma sonrası silme', async () => {
    const app = uygulamaOlustur({ depolar: depo, ayarlar: redisAyar, redis });
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('MISS');
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('HIT');
    const ttl = await redis.ttl('kural-seti:v1');
    expect(ttl).toBeGreaterThan(590);
    expect(ttl).toBeLessThanOrEqual(600);
    const yetki = `Bearer ${jwt.sign({ sub: 1, eposta: 'ali@x.com', sv: 0 }, redisAyar.jwtGizli, { algorithm: 'HS256' })}`;
    const ks = (await request(app).get('/api/admin/kural-seti').set('Authorization', yetki)).body;
    const secenek = ks.faaliyetTurleri.flatMap((/** @type {any} */ t) => t.secenekler)[0];
    const res = await request(app).patch(`/api/admin/puan-secenekleri/${secenek.id}`).set('Authorization', yetki).send({ puan: secenek.puan + 1 });
    expect(res.status).toBe(200);
    expect(await redis.exists('kural-seti:v1')).toBe(0);
    expect((await request(app).get('/api/kural-seti')).headers['x-onbellek']).toBe('MISS');
    expect(await redis.exists('admin:1')).toBe(1);
  });

  test('giriş sayacı Redis Lua betikleriyle sayılır, yeniden oluşturmada korunur, pencere süresi PX ile tutulur', async () => {
    const giris = (/** @type {any} */ app) => request(app).post('/api/admin/giris').send({ eposta: 'ali@x.com', sifre: 'yanlis' });
    const bir = uygulamaOlustur({ depolar: depo, ayarlar: redisAyar, redis, sinirlar: { giris: KISA } });
    expect((await giris(bir)).status).toBe(401);
    expect((await giris(bir)).status).toBe(401);
    const yeniden = uygulamaOlustur({ depolar: depo, ayarlar: redisAyar, redis, sinirlar: { giris: KISA } });
    expect((await giris(yeniden)).status).toBe(429);
    const anahtarlar = [];
    for await (const k of redis.scanIterator({ MATCH: 'sinir:giris:*' })) anahtarlar.push(...[k].flat());
    expect(anahtarlar).toHaveLength(1);
    expect(await redis.pTTL(anahtarlar[0])).toBeGreaterThan(0);
  });
});
