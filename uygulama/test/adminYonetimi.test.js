// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { uygulamaOlustur } from '../src/app.js';
import { bellekDepolar } from './yardimcilar/bellekDepolar.js';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' };
const SIFRE = 'ilk-sifre-2026';
const YENI_SIFRE = 'yeni-sifre-2027';
const GIZLI_ALANLAR = ['sifreHash', 'sifre_hash', 'oturumSurumu'];

/** @type {any} */
let depo;
/** @type {import('express').Express} */
let app;
/** @type {import('vitest').MockInstance} */
let bilgi;

beforeEach(async () => {
  const sifreHash = await bcrypt.hash(SIFRE, 4);
  depo = bellekDepolar({
    adminler: [
      { id: 1, adSoyad: 'Ali Admin', eposta: 'ali@x.com', sifreHash, aktif: true, oturumSurumu: 0, olusturmaTarihi: new Date('2026-01-01') },
      { id: 2, adSoyad: 'Veli Admin', eposta: 'veli@x.com', sifreHash, aktif: true, oturumSurumu: 3, olusturmaTarihi: new Date('2026-01-02') },
      { id: 3, adSoyad: 'Pasif Admin', eposta: 'pasif@x.com', sifreHash, aktif: false, oturumSurumu: 0, olusturmaTarihi: new Date('2026-01-03') },
    ],
  });
  app = uygulamaOlustur({ depolar: depo, ayarlar });
  bilgi = vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** @param {number} id @param {string} eposta @param {number} sv */
const tokenUret = (id, eposta, sv) => jwt.sign({ sub: id, eposta, sv }, ayarlar.jwtGizli, { algorithm: 'HS256' });
const ali = () => `Bearer ${tokenUret(1, 'ali@x.com', 0)}`;
const veli = () => `Bearer ${tokenUret(2, 'veli@x.com', 3)}`;

/** @param {any} gövde */
const gizliAlanYok = (gövde) => {
  const metin = JSON.stringify(gövde);
  for (const alan of GIZLI_ALANLAR) expect(metin).not.toContain(alan);
  expect(metin).not.toContain('$2');
};

describe('kimlik', () => {
  test('token olmadan tüm yönetim uçları 401', async () => {
    const uclar = [
      ['get', '/api/admin/ben'],
      ['get', '/api/admin/adminler'],
      ['post', '/api/admin/adminler'],
      ['patch', '/api/admin/adminler/1'],
      ['post', '/api/admin/sifre'],
    ];
    for (const [yontem, yol] of uclar) {
      const res = await /** @type {any} */ (request(app))[yontem](yol).send({});
      expect(res.status, `${yontem} ${yol}`).toBe(401);
    }
  });
});

describe('GET /api/admin/ben', () => {
  test('oturumdaki adminin güvenli bilgisini döner', async () => {
    const res = await request(app).get('/api/admin/ben').set('Authorization', ali());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 1, adSoyad: 'Ali Admin', eposta: 'ali@x.com' });
  });
});

describe('GET /api/admin/adminler', () => {
  test('id sırasıyla güvenli alanları döner', async () => {
    const res = await request(app).get('/api/admin/adminler').set('Authorization', ali());
    expect(res.status).toBe(200);
    expect(res.body.map((/** @type {any} */ a) => a.id)).toEqual([1, 2, 3]);
    expect(Object.keys(res.body[0]).sort()).toEqual(['adSoyad', 'aktif', 'eposta', 'id', 'olusturmaTarihi']);
    expect(res.body[2]).toMatchObject({ eposta: 'pasif@x.com', aktif: false });
    gizliAlanYok(res.body);
  });
});

describe('POST /api/admin/adminler', () => {
  /** @param {any} govde */
  const ekle = (govde) => request(app).post('/api/admin/adminler').set('Authorization', ali()).send(govde);

  test('yeni admin oluşturur, alanları düzenler ve güvenli alanları döner', async () => {
    const res = await ekle({ adSoyad: '  Ayşe Yılmaz ', eposta: '  Ayse@Ornek.COM ', sifre: 'uzun-sifre-2026' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 4, adSoyad: 'Ayşe Yılmaz', eposta: 'ayse@ornek.com', aktif: true });
    expect(Object.keys(res.body).sort()).toEqual(['adSoyad', 'aktif', 'eposta', 'id', 'olusturmaTarihi']);
    gizliAlanYok(res.body);

    const giris = await request(app).post('/api/admin/giris').send({ eposta: 'ayse@ornek.com', sifre: 'uzun-sifre-2026' });
    expect(giris.status).toBe(200);
  });

  test('denetim günlüğü yazılır, şifre yazılmaz', async () => {
    await ekle({ adSoyad: 'Ayşe', eposta: 'ayse@ornek.com', sifre: 'uzun-sifre-2026' });
    expect(bilgi).toHaveBeenCalledTimes(1);
    expect(bilgi).toHaveBeenCalledWith('[admin] ali@x.com admin ekledi: ayse@ornek.com');
    expect(JSON.stringify(bilgi.mock.calls)).not.toContain('uzun-sifre-2026');
  });

  test('aynı e-posta (büyük harfle bile) 409', async () => {
    const res = await ekle({ adSoyad: 'Başka', eposta: 'ALI@x.com', sifre: 'uzun-sifre-2026' });
    expect(res.status).toBe(409);
    expect(res.body.hata).toBe('Bu e-posta ile kayıtlı bir admin zaten var');
    expect(bilgi).not.toHaveBeenCalled();
  });

  test('depodan gelen 409 (yarış durumu) aynen döner', async () => {
    depo.admin.olustur = async () => {
      const { HttpHatasi } = await import('../src/utils/HttpHatasi.js');
      throw new HttpHatasi(409, 'Bu e-posta ile kayıtlı bir admin zaten var');
    };
    const res = await ekle({ adSoyad: 'Yeni', eposta: 'yeni@x.com', sifre: 'uzun-sifre-2026' });
    expect(res.status).toBe(409);
  });

  test.each([
    ['adSoyad eksik', { eposta: 'a@x.com', sifre: 'uzun-sifre-2026' }],
    ['adSoyad boş', { adSoyad: '   ', eposta: 'a@x.com', sifre: 'uzun-sifre-2026' }],
    ['adSoyad 121 karakter', { adSoyad: 'a'.repeat(121), eposta: 'a@x.com', sifre: 'uzun-sifre-2026' }],
    ['eposta geçersiz', { adSoyad: 'A', eposta: 'gecersiz', sifre: 'uzun-sifre-2026' }],
    ['eposta 161 karakter', { adSoyad: 'A', eposta: `${'a'.repeat(151)}@ornek.com`, sifre: 'uzun-sifre-2026' }],
    ['eposta eksik', { adSoyad: 'A', sifre: 'uzun-sifre-2026' }],
    ['sifre eksik', { adSoyad: 'A', eposta: 'a@x.com' }],
    ['sifre metin değil', { adSoyad: 'A', eposta: 'a@x.com', sifre: 123456789012 }],
    ['bilinmeyen alan', { adSoyad: 'A', eposta: 'a@x.com', sifre: 'uzun-sifre-2026', aktif: false }],
  ])('%s 400', async (_ad, govde) => {
    const res = await ekle(govde);
    expect(res.status).toBe(400);
  });

  test.each([
    ['kısa', 'kisa1', 'Şifre en az 12 karakter olmalı'],
    ['rakamsız', 'sadece-harfler', 'Şifre en az bir harf ve bir rakam içermeli'],
    ['harfsiz', '123456789012', 'Şifre en az bir harf ve bir rakam içermeli'],
  ])('%s şifre 400 ve Türkçe mesaj', async (_ad, sifre, ileti) => {
    const res = await ekle({ adSoyad: 'A', eposta: 'a@x.com', sifre });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe(ileti);
  });

  test('e-postayla aynı şifre 400', async () => {
    const res = await ekle({ adSoyad: 'A', eposta: 'uzun-eposta2026@x.com', sifre: 'UZUN-eposta2026@x.com' });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Şifre e-posta adresiyle aynı olamaz');
  });
});

describe('PATCH /api/admin/adminler/:id', () => {
  /** @param {string} id @param {any} govde @param {string} [yetki] */
  const yama = (id, govde, yetki = ali()) =>
    request(app).patch(`/api/admin/adminler/${id}`).set('Authorization', yetki).send(govde);

  test('başka admini pasifleştirir, oturum sürümünü artırır ve eski token düşer', async () => {
    const res = await yama('2', { aktif: false });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 2, eposta: 'veli@x.com', aktif: false });
    gizliAlanYok(res.body);
    expect(bilgi).toHaveBeenCalledWith('[admin] ali@x.com admin pasifleştirdi: veli@x.com');
    expect((await depo.admin.kimlikBilgisi(2)).oturumSurumu).toBe(4);

    const eski = await request(app).get('/api/admin/ben').set('Authorization', veli());
    expect(eski.status).toBe(401);
  });

  test('pasif admini yeniden etkinleştirir', async () => {
    const res = await yama('3', { aktif: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 3, aktif: true });
    expect(bilgi).toHaveBeenCalledWith('[admin] ali@x.com admin etkinleştirdi: pasif@x.com');
    const giris = await request(app).post('/api/admin/giris').send({ eposta: 'pasif@x.com', sifre: SIFRE });
    expect(giris.status).toBe(200);
  });

  test('kendini pasifleştirme 400', async () => {
    const res = await yama('1', { aktif: false });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Kendi hesabınızı pasifleştiremezsiniz');
    expect((await depo.admin.idIleBul(1)).aktif).toBe(true);
    expect(bilgi).not.toHaveBeenCalled();
  });

  test('depo son aktif admini pasifleştirmez', async () => {
    await depo.admin.aktifliginiAyarla(2, false);
    await expect(depo.admin.aktifliginiAyarla(1, false)).rejects.toMatchObject({
      durum: 400,
      message: 'Son aktif admin pasifleştirilemez',
    });
    expect((await depo.admin.idIleBul(1)).aktif).toBe(true);
    expect((await depo.admin.idIleBul(1)).oturumSurumu).toBe(0);
  });

  test('rota, depodan gelen son-admin hatasını 400 olarak döner (yarış durumu)', async () => {
    const { HttpHatasi } = await import('../src/utils/HttpHatasi.js');
    depo.admin.aktifliginiAyarla = async () => {
      throw new HttpHatasi(400, 'Son aktif admin pasifleştirilemez');
    };
    const res = await yama('2', { aktif: false });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Son aktif admin pasifleştirilemez');
    expect(bilgi).not.toHaveBeenCalled();
  });

  test('zaten aynı durumdaki admin için oturum sürümü değişmez', async () => {
    expect((await yama('2', { aktif: true })).status).toBe(200);
    expect((await depo.admin.kimlikBilgisi(2)).oturumSurumu).toBe(3);
  });

  test('bulunamayan admin 404', async () => {
    const res = await yama('99', { aktif: false });
    expect(res.status).toBe(404);
  });

  test.each(['abc', '0', '-1', '1.5', '1e3', '99999999999'])('geçersiz id %s 400', async (id) => {
    const res = await yama(id, { aktif: true });
    expect(res.status).toBe(400);
  });

  test.each([
    ['boş gövde', {}],
    ['aktif metin', { aktif: 'false' }],
    ['aktif sayı', { aktif: 0 }],
    ['bilinmeyen alan', { aktif: true, eposta: 'x@x.com' }],
  ])('%s 400', async (_ad, govde) => {
    const res = await yama('2', govde);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/admin/sifre', () => {
  /** @param {any} govde @param {string} [yetki] */
  const degistir = (govde, yetki = ali()) =>
    request(app).post('/api/admin/sifre').set('Authorization', yetki).send(govde);

  test('şifre değişir, eski token düşer, yeni token çalışır', async () => {
    const eskiToken = ali();
    const res = await degistir({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['token']);
    const yuk = /** @type {any} */ (jwt.verify(res.body.token, ayarlar.jwtGizli));
    expect(yuk).toMatchObject({ sub: 1, eposta: 'ali@x.com', sv: 1 });

    expect((await request(app).get('/api/admin/ben').set('Authorization', eskiToken)).status).toBe(401);
    expect((await request(app).get('/api/admin/ben').set('Authorization', `Bearer ${res.body.token}`)).status).toBe(200);
  });

  test('yeni şifreyle giriş yapılır, eskisiyle 401', async () => {
    await degistir({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
    const yeni = await request(app).post('/api/admin/giris').send({ eposta: 'ali@x.com', sifre: YENI_SIFRE });
    expect(yeni.status).toBe(200);
    const eski = await request(app).post('/api/admin/giris').send({ eposta: 'ali@x.com', sifre: SIFRE });
    expect(eski.status).toBe(401);
  });

  test('denetim günlüğü yazılır, şifreler yazılmaz', async () => {
    await degistir({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
    expect(bilgi).toHaveBeenCalledTimes(1);
    expect(bilgi).toHaveBeenCalledWith('[admin] ali@x.com admin şifresini değiştirdi: ali@x.com');
    const metin = JSON.stringify(bilgi.mock.calls);
    expect(metin).not.toContain(SIFRE);
    expect(metin).not.toContain(YENI_SIFRE);
  });

  test('mevcut şifre yanlışsa 400 ve değişiklik olmaz', async () => {
    const res = await degistir({ mevcutSifre: 'yanlis-sifre-123', yeniSifre: YENI_SIFRE });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Mevcut şifre hatalı');
    expect((await depo.admin.kimlikBilgisi(1)).oturumSurumu).toBe(0);
    expect(bilgi).not.toHaveBeenCalled();
  });

  test('yeni şifre kurala uymazsa 400', async () => {
    const res = await degistir({ mevcutSifre: SIFRE, yeniSifre: 'kisa1' });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Şifre en az 12 karakter olmalı');
    const rakamsiz = await degistir({ mevcutSifre: SIFRE, yeniSifre: 'sadece-harfler-var' });
    expect(rakamsiz.body.hata).toBe('Şifre en az bir harf ve bir rakam içermeli');
  });

  test('yeni şifre e-postayla aynıysa 400', async () => {
    const gecici = bellekDepolar({
      adminler: [{ id: 1, adSoyad: 'A', eposta: 'uzun-eposta2026@x.com', sifreHash: await bcrypt.hash(SIFRE, 4), aktif: true }],
    });
    const a = uygulamaOlustur({ depolar: gecici, ayarlar });
    const res = await request(a)
      .post('/api/admin/sifre')
      .set('Authorization', `Bearer ${tokenUret(1, 'uzun-eposta2026@x.com', 0)}`)
      .send({ mevcutSifre: SIFRE, yeniSifre: 'uzun-eposta2026@x.com' });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Şifre e-posta adresiyle aynı olamaz');
  });

  test('yeni şifre mevcutla aynıysa 400', async () => {
    const res = await degistir({ mevcutSifre: SIFRE, yeniSifre: SIFRE });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Yeni şifre mevcut şifreyle aynı olamaz');
  });

  test.each([
    ['boş gövde', {}],
    ['mevcutSifre eksik', { yeniSifre: YENI_SIFRE }],
    ['yeniSifre eksik', { mevcutSifre: SIFRE }],
    ['metin olmayan', { mevcutSifre: 1, yeniSifre: 2 }],
    ['bilinmeyen alan', { mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE, x: 1 }],
  ])('%s 400', async (_ad, govde) => {
    const res = await degistir(govde);
    expect(res.status).toBe(400);
  });

  test('başka adminin şifresine dokunmaz', async () => {
    await degistir({ mevcutSifre: SIFRE, yeniSifre: YENI_SIFRE });
    const veliGiris = await request(app).post('/api/admin/giris').send({ eposta: 'veli@x.com', sifre: SIFRE });
    expect(veliGiris.status).toBe(200);
  });
});

describe('deneme sınırları', () => {
  const kisa = { pencereMs: 60_000, enFazla: 2 };

  test('şifre ucu: hatalı mevcut şifre denemeleri admin başına sınırlanır, 429 döner', async () => {
    const sinirli = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { sifre: kisa } });
    const dene = (/** @type {string} */ yetki, /** @type {string} */ mevcut) =>
      request(sinirli).post('/api/admin/sifre').set('Authorization', yetki).send({ mevcutSifre: mevcut, yeniSifre: YENI_SIFRE });
    expect((await dene(ali(), 'yanlis-sifre-1')).status).toBe(400);
    expect((await dene(ali(), 'yanlis-sifre-2')).status).toBe(400);
    const res = await dene(ali(), SIFRE);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ hata: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
    // başka admin etkilenmez
    expect((await dene(veli(), SIFRE)).status).toBe(200);
  });

  test('şifre ucu: başarılı istekler sayaca girmez', async () => {
    const sinirli = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { sifre: kisa } });
    let yetki = ali();
    for (const [mevcut, yeni] of [[SIFRE, 'ikinci-sifre-2027'], ['ikinci-sifre-2027', 'ucuncu-sifre-2028'], ['ucuncu-sifre-2028', 'dorduncu-sifre-2029']]) {
      const res = await request(sinirli).post('/api/admin/sifre').set('Authorization', yetki).send({ mevcutSifre: mevcut, yeniSifre: yeni });
      expect(res.status).toBe(200);
      yetki = `Bearer ${res.body.token}`;
    }
  });

  test('şifre ucu: kimliksiz istek sayaca girmeden 401 alır', async () => {
    const sinirli = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { sifre: kisa } });
    for (let i = 0; i < 4; i++) {
      expect((await request(sinirli).post('/api/admin/sifre').send({})).status).toBe(401);
    }
  });

  test('yeni POST ve PATCH yönetim uçları genel yazma sınırına tabidir', async () => {
    const sinirli = uygulamaOlustur({ depolar: depo, ayarlar, sinirlar: { yazma: kisa } });
    const yeni = { adSoyad: 'Ayşe', eposta: 'ayse@ornek.com', sifre: 'uzun-sifre-2026' };
    expect((await request(sinirli).post('/api/admin/adminler').set('Authorization', ali()).send(yeni)).status).toBe(201);
    expect((await request(sinirli).patch('/api/admin/adminler/2').set('Authorization', ali()).send({ aktif: false })).status).toBe(200);
    const res = await request(sinirli).post('/api/admin/adminler').set('Authorization', ali()).send({ ...yeni, eposta: 'b@ornek.com' });
    expect(res.status).toBe(429);
    expect((await request(sinirli).patch('/api/admin/adminler/2').set('Authorization', ali()).send({ aktif: true })).status).toBe(429);
    expect((await request(sinirli).get('/api/admin/adminler').set('Authorization', ali())).status).toBe(200);
  });
});

describe('e-posta ön denetimi', () => {
  test('var olan e-posta için bcrypt özeti üretilmeden 409 döner', async () => {
    const hash = vi.spyOn(bcrypt, 'hash');
    const res = await request(app).post('/api/admin/adminler').set('Authorization', ali())
      .send({ adSoyad: 'Başka', eposta: 'veli@x.com', sifre: 'uzun-sifre-2026' });
    expect(res.status).toBe(409);
    expect(hash).not.toHaveBeenCalled();
  });
});
