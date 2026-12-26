// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { HesaplamaMotoru, KuralSeti } from '../src/utils/hesaplama.js';
import { uygulamaOlustur } from '../src/app.js';
import { adminRoutes } from '../src/routes/adminRoutes.js';
import { kuralSetiService } from '../src/services/kuralSetiService.js';
import { hataYakalayici } from '../src/middleware/hata.js';
import { HttpHatasi } from '../src/utils/HttpHatasi.js';
import { kuralSetiniDogrula } from '../src/services/kuralSetiDogrulayici.js';
import { kuralSetiJsonu } from '../src/services/kuralSetiDonusturucu.js';
import { seedDepolar } from './yardimcilar/seedDepolar.js';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' };
const token = jwt.sign({ sub: 1, eposta: 'admin@x.com', sv: 0 }, ayarlar.jwtGizli, { algorithm: 'HS256' });
const YETKI = ['Authorization', `Bearer ${token}`];
const KORUMA = 'Bu alan panelden değiştirilemez';

function yeni() {
  const depo = seedDepolar();
  const app = uygulamaOlustur({ depolar: depo, ayarlar });
  return {
    depo,
    app,
    /** @param {string} yol */ get: (yol) => request(app).get(yol).set(YETKI[0], YETKI[1]),
    /** @param {string} yol @param {any} govde */ patch: (yol, govde) => request(app).patch(yol).set(YETKI[0], YETKI[1]).send(govde),
    /** @param {string} yol @param {any} govde */ put: (yol, govde) => request(app).put(yol).set(YETKI[0], YETKI[1]).send(govde),
    async yonetim() {
      return (await request(app).get('/api/admin/kural-seti').set(YETKI[0], YETKI[1])).body;
    },
  };
}

/** @param {any} ks @param {(k: any) => boolean} f */
const kosulBul = (ks, f) => ks.kosullar.find(f);

describe('kimlik', () => {
  test('token olmadan tüm admin uçları 401', async () => {
    const { app } = yeni();
    const uclar = [
      ['get', '/api/admin/kural-seti'],
      ['patch', '/api/admin/puan-secenekleri/1'],
      ['patch', '/api/admin/faaliyet-turleri/1'],
      ['put', '/api/admin/yazar-carpanlari'],
      ['patch', '/api/admin/tavanlar/1'],
      ['patch', '/api/admin/kosullar/1'],
    ];
    for (const [yontem, yol] of uclar) {
      const res = await /** @type {any} */ (request(app))[yontem](yol).send({});
      expect(res.status, `${yontem} ${yol}`).toBe(401);
    }
  });
});

describe('GET /api/admin/kural-seti', () => {
  test('pasif faaliyet türleri de gelir, herkese açık uçta gelmez', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/faaliyet-turleri/1', { aktif: false })).status).toBe(200);
    const yonetim = await t.yonetim();
    expect(yonetim.faaliyetTurleri.find((/** @type {any} */ f) => f.id === 1).aktif).toBe(false);
    const acik = await request(t.app).get('/api/kural-seti');
    expect(acik.body.faaliyetTurleri.some((/** @type {any} */ f) => f.id === 1)).toBe(false);
  });
});

describe('PATCH puan-secenekleri', () => {
  test('puan değişince herkese açık kural seti ve motor yeni sonucu verir', async () => {
    const t = yeni();
    const ks = await t.yonetim();
    const secenek = ks.faaliyetTurleri.find((/** @type {any} */ f) => f.kod === 'A-1a').secenekler.find((/** @type {any} */ s) => s.secenekKodu === 'yuzde10');
    expect(secenek.puan).toBe(90);

    const res = await t.patch(`/api/admin/puan-secenekleri/${secenek.id}`, { puan: 100 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual(await t.yonetim());
    expect(new Date(res.body.guncellenmeTarihi).getTime()).toBeGreaterThan(new Date(ks.guncellenmeTarihi).getTime());

    const acik = (await request(t.app).get('/api/kural-seti')).body;
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(acik));
    const rapor = motor.calistir([{ id: 'a1', kod: 'A-1a', secenek: 'yuzde10' }], {
      kadro: 'DOCENT', temelAlan: 'MUH', basvuruTarihi: '2027-05-01',
    });
    expect(rapor.liste[0].hamPuan).toBe(100);
  });

  test('etiket de güncellenir', async () => {
    const t = yeni();
    const res = await t.patch('/api/admin/puan-secenekleri/1', { puan: 90, etiket: 'Yeni etiket' });
    expect(res.status).toBe(200);
    expect(res.body.faaliyetTurleri.flatMap((/** @type {any} */ f) => f.secenekler).find((/** @type {any} */ s) => s.id === 1).etiket).toBe('Yeni etiket');
  });

  test.each([
    ['negatif puan', { puan: -1 }],
    ['sınırın üstü', { puan: 1001 }],
    ['metin olarak sayı', { puan: '90' }],
    ['puan yok', { etiket: 'x' }],
    ['boş etiket', { puan: 5, etiket: '' }],
    ['uzun etiket', { puan: 5, etiket: 'x'.repeat(101) }],
    ['bilinmeyen alan', { puan: 5, secenekKodu: 'x' }],
    ['ikiden çok ondalık', { puan: 5.123 }],
  ])('%s 400 döner ve hiçbir şey değişmez', async (_ad, govde) => {
    const t = yeni();
    const once = await t.yonetim();
    const res = await t.patch('/api/admin/puan-secenekleri/1', govde);
    expect(res.status).toBe(400);
    expect(await t.yonetim()).toEqual(once);
  });

  test('bilinmeyen id 404', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/puan-secenekleri/999999', { puan: 5 })).status).toBe(404);
    expect((await t.patch('/api/admin/puan-secenekleri/abc', { puan: 5 })).status).toBe(404);
  });
});

describe('PATCH faaliyet-turleri', () => {
  test('aktif ve açıklama güncellenir', async () => {
    const t = yeni();
    const res = await t.patch('/api/admin/faaliyet-turleri/1', { aciklama: 'Yeni', aktif: false });
    expect(res.status).toBe(200);
    const tur = res.body.faaliyetTurleri.find((/** @type {any} */ f) => f.id === 1);
    expect(tur.aciklama).toBe('Yeni');
    expect(tur.aktif).toBe(false);
    expect((await t.patch('/api/admin/faaliyet-turleri/1', { aciklama: null })).status).toBe(200);
  });

  test('sayısal yöntem parametresi kısmi gönderimle güncellenir, kardeşler korunur', async () => {
    const t = yeni();
    const ks = await t.yonetim();
    const rol = ks.faaliyetTurleri.find((/** @type {any} */ f) => f.puanlamaYontemi === 'ROL');
    const onceki = rol.yontemParametreleri;
    const res = await t.patch(`/api/admin/faaliyet-turleri/${rol.id}`, { yontemParametreleri: { roller: { yurutucu: 7 } } });
    expect(res.status).toBe(200);
    const sonra = res.body.faaliyetTurleri.find((/** @type {any} */ f) => f.id === rol.id).yontemParametreleri;
    expect(sonra.roller.yurutucu).toBe(7);
    expect(sonra.roller.danisman).toBe(onceki.roller.danisman);
    expect(sonra.bursiyerMinAy).toBe(onceki.bursiyerMinAy);
  });

  test('miktarlı türde minMiktar sayısal olarak değişir', async () => {
    const t = yeni();
    const ks = await t.yonetim();
    const tur = ks.faaliyetTurleri.find((/** @type {any} */ f) => f.yontemParametreleri.minMiktar !== undefined);
    const res = await t.patch(`/api/admin/faaliyet-turleri/${tur.id}`, { yontemParametreleri: { minMiktar: 4 } });
    expect(res.status).toBe(200);
  });

  test.each([
    ['birim metni', { birim: 'ay' }],
    ['yeni anahtar', { yeniAnahtar: 1 }],
  ])('miktarlı türde %s değiştirilemez', async (_ad, yp) => {
    const t = yeni();
    const once = await t.yonetim();
    const res = await t.patch('/api/admin/faaliyet-turleri/49', { yontemParametreleri: yp });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe(KORUMA);
    expect(await t.yonetim()).toEqual(once);
  });

  test('rol anahtarı eklenemez, sayı metne çevrilemez, negatif olamaz', async () => {
    const t = yeni();
    const once = await t.yonetim();
    const rol = once.faaliyetTurleri.find((/** @type {any} */ f) => f.puanlamaYontemi === 'ROL');
    const yol = `/api/admin/faaliyet-turleri/${rol.id}`;
    const ekle = await t.patch(yol, { yontemParametreleri: { roller: { yeniRol: 3 } } });
    expect(ekle.status).toBe(400);
    expect(ekle.body.hata).toBe(KORUMA);
    expect(ekle.body.ayrinti).toEqual(['roller.yeniRol']);
    expect((await t.patch(yol, { yontemParametreleri: { roller: { yurutucu: '7' } } })).status).toBe(400);
    expect((await t.patch(yol, { yontemParametreleri: { roller: { yurutucu: -1 } } })).status).toBe(400);
    expect((await t.patch(yol, { yontemParametreleri: { roller: { yurutucu: null } } })).status).toBe(400);
    expect(await t.yonetim()).toEqual(once);
  });

  test('bilinmeyen id 404; bilinmeyen gövde alanı 400', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/faaliyet-turleri/999999', { aktif: true })).status).toBe(404);
    expect((await t.patch('/api/admin/faaliyet-turleri/1', { kod: 'X' })).status).toBe(400);
    expect((await t.patch('/api/admin/faaliyet-turleri/1', {})).status).toBe(400);
  });
});

describe('PUT yazar-carpanlari', () => {
  const GECERLI = [
    { yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null },
    { yazarSayisiMin: 2, yazarSayisiMax: 5, ilkIsim: 0.9, digerleri: 0.5 },
    { yazarSayisiMin: 6, yazarSayisiMax: null, ilkIsim: 0.4, digerleri: 0.1 },
  ];

  test('tüm tabloyu değiştirir', async () => {
    const t = yeni();
    const res = await t.put('/api/admin/yazar-carpanlari', GECERLI);
    expect(res.status).toBe(200);
    expect(res.body.yazarCarpanlari.map((/** @type {any} */ c) => [c.yazarSayisiMin, c.yazarSayisiMax, c.ilkIsim, c.digerleri])).toEqual([
      [1, 1, 1, null], [2, 5, 0.9, 0.5], [6, null, 0.4, 0.1],
    ]);
    expect(res.body).toEqual(await t.yonetim());
    const acik = (await request(t.app).get('/api/kural-seti')).body;
    expect(acik.yazarCarpanlari).toHaveLength(3);
  });

  test('seed Ek-1 tablosu değişmeden geri gönderilince 200 döner', async () => {
    const t = yeni();
    const once = await t.yonetim();
    const govde = once.yazarCarpanlari.map(({ id, ...s }) => s);
    const res = await t.put('/api/admin/yazar-carpanlari', govde);
    expect(res.status).toBe(200);
    expect(res.body.yazarCarpanlari.map(({ id, ...s }) => s)).toEqual(govde);
  });

  test('sırasız gönderilse de kabul edilir', async () => {
    const t = yeni();
    expect((await t.put('/api/admin/yazar-carpanlari', [...GECERLI].reverse())).status).toBe(200);
  });

  test.each([
    ['çakışan aralık', [GECERLI[0], { ...GECERLI[1], yazarSayisiMin: 1 }, GECERLI[2]]],
    ['boşluklu aralık', [GECERLI[0], { ...GECERLI[1], yazarSayisiMin: 3 }, GECERLI[2]]],
    ['1\'den başlamıyor', [{ ...GECERLI[1], yazarSayisiMin: 2 }, GECERLI[2]]],
    ['son aralık açık değil', [GECERLI[0], { ...GECERLI[1], yazarSayisiMax: 9 }]],
    ['ortada açık aralık', [GECERLI[0], { ...GECERLI[1], yazarSayisiMax: null }, GECERLI[2]]],
    ['max < min', [GECERLI[0], { ...GECERLI[1], yazarSayisiMax: 1 }, GECERLI[2]]],
    ['1.2 çarpan', [{ ...GECERLI[0], ilkIsim: 1.2 }, GECERLI[1], GECERLI[2]]],
    ['üç ondalıktan fazla çarpan', [{ ...GECERLI[0], ilkIsim: 0.9555 }, GECERLI[1], GECERLI[2]]],
    ['negatif çarpan', [GECERLI[0], { ...GECERLI[1], digerleri: -0.1 }, GECERLI[2]]],
    ['ondalık yazar sayısı', [GECERLI[0], { ...GECERLI[1], yazarSayisiMin: 2.5 }, GECERLI[2]]],
    ['çok yazarlı satırda digerleri yok', [GECERLI[0], { ...GECERLI[1], digerleri: null }, GECERLI[2]]],
    ['boş dizi', []],
    ['dizi değil', { a: 1 }],
    ['metin çarpan', [{ ...GECERLI[0], ilkIsim: '1' }, GECERLI[1], GECERLI[2]]],
  ])('%s 400 döner ve tablo değişmez', async (_ad, govde) => {
    const t = yeni();
    const once = await t.yonetim();
    const res = await t.put('/api/admin/yazar-carpanlari', govde);
    expect(res.status).toBe(400);
    expect(await t.yonetim()).toEqual(once);
  });
});

describe('PATCH tavanlar', () => {
  test('sayısal parametre güncellenir, kardeşler korunur', async () => {
    const t = yeni();
    const ks = await t.yonetim();
    const tavan = ks.tavanlar.find((/** @type {any} */ x) => x.parametreler.ustSinir === 20);
    const res = await t.patch(`/api/admin/tavanlar/${tavan.id}`, { parametreler: { ustSinir: 25 } });
    expect(res.status).toBe(200);
    const sonra = res.body.tavanlar.find((/** @type {any} */ x) => x.id === tavan.id);
    expect(sonra.parametreler).toEqual({ ...tavan.parametreler, ustSinir: 25 });
    expect(sonra.kapsam).toEqual(tavan.kapsam);
  });

  test.each([
    ['pencereYil null iken sayı verilmesi', { pencereYil: 3 }, 8],
    ['yeni anahtar', { yeni: 1 }, 7],
    ['dönem metni', { donem: 'ay' }, 4],
    ['grupAlani metni', { grupAlani: 'x' }, 1],
  ])('%s yapı değişikliği olarak reddedilir', async (_ad, parametreler, id) => {
    const t = yeni();
    const once = await t.yonetim();
    const res = await t.patch(`/api/admin/tavanlar/${id}`, { parametreler });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe(KORUMA);
    expect(await t.yonetim()).toEqual(once);
  });

  test('kapsam ve tip gövdede kabul edilmez', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/tavanlar/7', { parametreler: { ustSinir: 1 }, kapsam: {} })).status).toBe(400);
    expect((await t.patch('/api/admin/tavanlar/7', { parametreler: { ustSinir: 1 }, tip: 'ORANSAL' })).status).toBe(400);
  });

  test('metin olarak sayı ("abc", "90") reddedilir, hiçbir şey değişmez', async () => {
    const t = yeni();
    const once = await t.yonetim();
    expect((await t.patch('/api/admin/tavanlar/9', { parametreler: { oran: 'abc' } })).status).toBe(400);
    expect((await t.patch('/api/admin/tavanlar/9', { parametreler: { oran: '0.3' } })).status).toBe(400);
    expect((await t.patch('/api/admin/tavanlar/9', { parametreler: { oran: -0.1 } })).status).toBe(400);
    expect(await t.yonetim()).toEqual(once);
  });

  test('bilinmeyen id 404', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/tavanlar/999999', { parametreler: { oran: 0.1 } })).status).toBe(404);
  });
});

describe('PATCH kosullar', () => {
  test('esik ve iç içe sayılar güncellenir', async () => {
    const t = yeni();
    const ks = await t.yonetim();
    const min = kosulBul(ks, (/** @type {any} */ k) => k.kadro === 'DOCENT' && k.temelAlan === 'MUH' && k.tip === 'MIN_PUAN');
    const res = await t.patch(`/api/admin/kosullar/${min.id}`, { parametreler: { esik: 120 } });
    expect(res.status).toBe(200);
    const sonra = res.body.kosullar.find((/** @type {any} */ k) => k.id === min.id);
    expect(sonra.parametreler).toEqual({ ...min.parametreler, esik: 120 });

    const alt = kosulBul(ks, (/** @type {any} */ k) => k.parametreler.altEsik);
    const r2 = await t.patch(`/api/admin/kosullar/${alt.id}`, { parametreler: { altEsik: { esik: 1 } } });
    expect(r2.status).toBe(200);
    expect(r2.body.kosullar.find((/** @type {any} */ k) => k.id === alt.id).parametreler.altEsik.esik).toBe(1);

    const beyan = kosulBul(ks, (/** @type {any} */ k) => k.parametreler.beklenen?.min !== undefined);
    const r3 = await t.patch(`/api/admin/kosullar/${beyan.id}`, {
      parametreler: { beklenen: { min: 9 } }, mesajSablonu: 'Yeni ileti', aciklama: 'Yeni açıklama',
    });
    expect(r3.status).toBe(200);
    const b = r3.body.kosullar.find((/** @type {any} */ k) => k.id === beyan.id);
    expect(b.parametreler.beklenen.min).toBe(9);
    expect(b.mesajSablonu).toBe('Yeni ileti');
    expect(b.aciklama).toBe('Yeni açıklama');
  });

  test.each([
    ['kodlar', (/** @type {any} */ k) => k.parametreler.kodlar && k.tip === 'MIN_PUAN', { kodlar: ['A-1a'] }],
    ['kategoriler', (/** @type {any} */ k) => k.parametreler.kategoriler, { kategoriler: ['A'] }],
    ['tarihSiniri', (/** @type {any} */ k) => k.parametreler.tarihSiniri, { tarihSiniri: 'doktora' }],
    ['kullanilanlarDahil', (/** @type {any} */ k) => k.parametreler.kullanilanlarDahil !== undefined, { kullanilanlarDahil: false }],
    ['esikCarpaniBeyan', (/** @type {any} */ k) => k.parametreler.esikCarpaniBeyan, { esikCarpaniBeyan: 'X' }],
    ['beyanKodu', (/** @type {any} */ k) => k.parametreler.beyanKodu, { beyanKodu: 'X' }],
    ['beklenen.esit', (/** @type {any} */ k) => k.parametreler.beklenen?.esit !== undefined, { beklenen: { esit: false } }],
    ['yeni anahtar', (/** @type {any} */ k) => k.tip === 'MIN_PUAN', { yeniAnahtar: 5 }],
  ])('%s alanı panelden değiştirilemez', async (_ad, secici, parametreler) => {
    const t = yeni();
    const once = await t.yonetim();
    const k = kosulBul(once, secici);
    const res = await t.patch(`/api/admin/kosullar/${k.id}`, { parametreler });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe(KORUMA);
    expect(await t.yonetim()).toEqual(once);
  });

  test('tip, tuketir, referansToplam, sira, ustKosulId gövdede kabul edilmez', async () => {
    const t = yeni();
    for (const ek of [{ tip: 'BEYAN' }, { tuketir: true }, { referansToplam: true }, { sira: 3 }, { ustKosulId: null }]) {
      const res = await t.patch('/api/admin/kosullar/15', { parametreler: { esik: 61 }, ...ek });
      expect(res.status, JSON.stringify(ek)).toBe(400);
    }
  });

  test('uzun mesaj şablonu ve boş gövde 400', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/kosullar/15', { mesajSablonu: 'x'.repeat(256) })).status).toBe(400);
    expect((await t.patch('/api/admin/kosullar/15', {})).status).toBe(400);
  });

  test('bilinmeyen id 404', async () => {
    const t = yeni();
    expect((await t.patch('/api/admin/kosullar/999999', { aciklama: 'x' })).status).toBe(404);
  });
});

describe('tam sayı yaprakları', () => {
  test.each([
    ['kosullar', 'kosullar', (/** @type {any} */ k) => k.parametreler.adet !== undefined, { adet: 1.5 }, 'adet'],
    ['tavanlar', 'tavanlar', (/** @type {any} */ x) => x.parametreler.maxAdet !== undefined, { maxAdet: 2.5 }, 'maxAdet'],
  ])('%s: tam sayı olmayan %s değeri 400 ile reddedilir', async (_ad, yol, secici, parametreler, anahtar) => {
    const t = yeni();
    const once = await t.yonetim();
    const kayit = once[yol].find(secici);
    const res = await t.patch(`/api/admin/${yol}/${kayit.id}`, { parametreler });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Bu alan tam sayı olmalıdır');
    expect(res.body.ayrinti).toEqual([anahtar]);
    expect(await t.yonetim()).toEqual(once);
  });

  test('jüri üye sayısı (seçenek koduna göre) kesirli olamaz, tam sayı kabul edilir', async () => {
    const t = yeni();
    const { body: once } = await t.get('/api/admin/kural-seti');
    const yol = `/api/admin/faaliyet-turleri/${once.faaliyetTurleri.find((/** @type {any} */ f) => f.kod === 'H-2').id}`;
    const red = await t.patch(yol, { yontemParametreleri: { juriUyeSayisi: { doktora: 4.5 } } });
    expect([red.status, red.body.ayrinti]).toEqual([400, ['juriUyeSayisi.doktora']]);
    const kabul = await t.patch(yol, { yontemParametreleri: { juriUyeSayisi: { doktora: 7 } } });
    expect(kabul.status).toBe(200);
  });

  test('faaliyet türünde bursiyerMinAy kesirli olamaz, tam sayı kabul edilir', async () => {
    const t = yeni();
    const once = await t.yonetim();
    const rol = once.faaliyetTurleri.find((/** @type {any} */ f) => f.yontemParametreleri.bursiyerMinAy !== undefined);
    const yol = `/api/admin/faaliyet-turleri/${rol.id}`;
    const red = await t.patch(yol, { yontemParametreleri: { bursiyerMinAy: 6.5 } });
    expect(red.status).toBe(400);
    expect(red.body.ayrinti).toEqual(['bursiyerMinAy']);
    expect((await t.patch(yol, { yontemParametreleri: { bursiyerMinAy: 3 } })).status).toBe(200);
  });
});

describe('doğrulama ve geri alma', () => {
  test('seed kural seti doğrulamadan geçer', async () => {
    const json = kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari(), { pasifleriDahilEt: true });
    expect(() => kuralSetiniDogrula(json)).not.toThrow();
  });

  test('doğrulayıcı sekiz kadro/alan çiftinin tamamını dener (DR_OGR_YENIDEN/MIM_SOS_SAG dahil)', async () => {
    const json = kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari(), { pasifleriDahilEt: true });
    const casus = vi.spyOn(KuralSeti.prototype, 'kosullar');
    try {
      kuralSetiniDogrula(json);
      const ciftler = new Set(casus.mock.calls.map(([kadro, alan]) => `${kadro}/${alan}`));
      expect(ciftler.size).toBe(8);
      expect(ciftler.has('DR_OGR_YENIDEN/MIM_SOS_SAG')).toBe(true);
    } finally {
      casus.mockRestore();
    }
  });

  test('bozuk kural seti 400 "Değişiklik kural setini bozuyor" ile reddedilir', async () => {
    const json = kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari(), { pasifleriDahilEt: true });
    json.tavanlar.find((/** @type {any} */ t) => t.tip === 'DONEMSEL_ADET').parametreler.donem = 'ay';
    try {
      kuralSetiniDogrula(json);
      expect.unreachable();
    } catch (hata) {
      expect(hata).toBeInstanceOf(HttpHatasi);
      expect(/** @type {any} */ (hata).durum).toBe(400);
      expect(/** @type {any} */ (hata).message).toMatch(/^Değişiklik kural setini bozuyor: /);
    }
  });

  test('doğrulama başarısız olursa yazma geri alınır (GET ile okunur)', async () => {
    const depo = seedDepolar();
    const app = express();
    app.use(express.json());
    const servis = kuralSetiService({
      depolar: depo,
      dogrula: () => { throw new HttpHatasi(400, 'Değişiklik kural setini bozuyor: deneme'); },
    });
    app.use('/api', adminRoutes({ depolar: depo, ayarlar, kuralSetiService: servis }));
    app.use(hataYakalayici);
    const get = () => request(app).get('/api/admin/kural-seti').set(YETKI[0], YETKI[1]);
    const once = (await get()).body;

    const res = await request(app).patch('/api/admin/puan-secenekleri/1').set(YETKI[0], YETKI[1]).send({ puan: 100 });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Değişiklik kural setini bozuyor: deneme');
    expect((await get()).body).toEqual(once);

    const r2 = await request(app).put('/api/admin/yazar-carpanlari').set(YETKI[0], YETKI[1]).send([
      { yazarSayisiMin: 1, yazarSayisiMax: null, ilkIsim: 1, digerleri: null },
    ]);
    expect(r2.status).toBe(400);
    expect((await get()).body).toEqual(once);
  });

  test('gerçek doğrulayıcı kural setini bozan yazmayı geri alır', async () => {
    const t = yeni();
    const once = await t.yonetim();
    // Doğrulayıcı sürecin başına yerleşik; depoda doğrudan bozuk veri yazılırsa islem() geri alır.
    await expect(t.depo.islem(async (d) => {
      await d.kuralSeti.tavanGuncelle(7, { parametreler: { ...once.tavanlar.find((/** @type {any} */ x) => x.id === 7).parametreler, ustSinir: 1 } });
      await d.kuralSeti.dokun();
      kuralSetiniDogrula({ ...kuralSetiJsonu(await d.kuralSeti.satirlari()), tavanlar: [{ tip: 'BILINMEYEN', kapsam: {}, parametreler: {} }] });
    })).rejects.toThrow(/Değişiklik kural setini bozuyor/);
    expect(await t.yonetim()).toEqual(once);
  });
});
