// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { KuralSeti } from '../src/utils/hesaplama.js';
import { uygulamaOlustur } from '../src/app.js';
import { bellekDepolar } from './yardimcilar/bellekDepolar.js';
import { kuralSetiJsonu } from '../src/services/kuralSetiDonusturucu.js';

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'gizli', jwtSure: '8h' };

function kucukSatirlar() {
  return {
    kuralSeti: {
      id: 1, ad: 'Deneme Seti', versiyon: 'v1',
      yururlukTarihi: new Date('2027-04-01T00:00:00.000Z'),
      guncellenmeTarihi: new Date('2026-11-25T14:32:00.000Z'),
    },
    kategoriler: [
      { id: 2, kuralSetiId: 1, kod: 'B', ad: 'Ulusal', sira: 2 },
      { id: 1, kuralSetiId: 1, kod: 'A', ad: 'Uluslararası', sira: 1 },
    ],
    faaliyetTurleri: [
      {
        id: 8, kuralSetiId: 1, kategoriKod: 'B', kod: 'B-1', ad: 'Pasif tür', puanlamaYontemi: 'SECENEKLI',
        yontemParametreleri: {}, aciklama: null, aktif: false, sira: 2, secenekler: [],
      },
      {
        id: 7, kuralSetiId: 1, kategoriKod: 'A', kod: 'A-1a', ad: 'Makale', puanlamaYontemi: 'SECENEKLI',
        yontemParametreleri: {}, aciklama: 'Tablo 2', aktif: true, sira: 1,
        secenekler: [
          { id: 16, faaliyetTuruId: 7, secenekKodu: 'Q2', etiket: 'Q2', puan: 70, sira: 2 },
          { id: 15, faaliyetTuruId: 7, secenekKodu: 'Q1', etiket: 'Q1', puan: 90, sira: 1 },
        ],
      },
    ],
    yazarCarpanlari: [
      { id: 2, kuralSetiId: 1, yazarSayisiMin: 2, yazarSayisiMax: null, ilkIsim: 0.5, digerleri: 0.25 },
      { id: 1, kuralSetiId: 1, yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null },
    ],
    tavanlar: [],
    kosullar: [],
    baslicaEserKurallari: [],
  };
}

describe('GET /api/kural-seti', () => {
  test('sözleşme biçiminde döner, Decimal değerler sayıdır', async () => {
    const res = await request(uygulamaOlustur({ depolar: bellekDepolar(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
    expect(res.status).toBe(200);
    expect(res.body.faaliyetTurleri[0].secenekler[0].puan).toBe(90);
    expect(res.body.yururlukTarihi).toBe('2027-04-01');
    expect(res.body.guncellenmeTarihi).toBe('2026-11-25T14:32:00.000Z');
    expect(res.body.faaliyetTurleri[0].kategori).toBe('A');
    expect(res.body.kategoriler.map((/** @type {any} */ k) => k.kod)).toEqual(['A', 'B']);
    expect(res.body.yazarCarpanlari.map((/** @type {any} */ c) => c.yazarSayisiMin)).toEqual([1, 2]);
    expect(res.body.yazarCarpanlari[0].digerleri).toBeNull();
  });

  test('pasif faaliyet türü yanıta girmez', async () => {
    const res = await request(uygulamaOlustur({ depolar: bellekDepolar(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
    expect(res.body.faaliyetTurleri.map((/** @type {any} */ t) => t.kod)).toEqual(['A-1a']);
  });

  test('dönen JSON hesaplama paketinde KuralSeti.jsondanOlustur ile kurulur', async () => {
    const res = await request(uygulamaOlustur({ depolar: bellekDepolar(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
    const ks = KuralSeti.jsondanOlustur(res.body);
    expect(ks.faaliyetTuru('A-1a')?.puan('Q1')).toBe(90);
    expect(ks.faaliyetTuru('B-1')).toBeNull();
  });

  test('depo erişilemezse 503', async () => {
    const depo = bellekDepolar(kucukSatirlar(), { hataVer: true });
    const res = await request(uygulamaOlustur({ depolar: depo, ayarlar })).get('/api/kural-seti');
    expect(res.status).toBe(503);
    expect(res.body.hata).toBe('Veritabanına ulaşılamıyor');
  });
});

describe('kuralSetiJsonu', () => {
  test('Decimal benzeri nesneleri sayıya çevirir, null korunur', () => {
    const satirlar = kucukSatirlar();
    const ondalik = (/** @type {number} */ n) => ({ toString: () => String(n), valueOf: () => String(n) });
    satirlar.faaliyetTurleri[1].secenekler[1].puan = /** @type {any} */ (ondalik(90.5));
    satirlar.yazarCarpanlari[0].ilkIsim = /** @type {any} */ (ondalik(0.333));
    const json = kuralSetiJsonu(satirlar);
    expect(json.faaliyetTurleri[0].secenekler[0].puan).toBe(90.5);
    expect(json.yazarCarpanlari[1].ilkIsim).toBe(0.333);
    expect(json.yazarCarpanlari[1].digerleri).toBe(0.25);
    expect(json.yazarCarpanlari[0].digerleri).toBeNull();
  });

  test('pasifleriDahilEt pasif türleri de getirir', () => {
    const json = kuralSetiJsonu(kucukSatirlar(), { pasifleriDahilEt: true });
    expect(json.faaliyetTurleri.map((/** @type {any} */ t) => t.kod)).toEqual(['A-1a', 'B-1']);
  });
});

describe('bellekDepolar.islem', () => {
  test('hata olursa değişiklikleri geri alır ve hatayı yeniden fırlatır', async () => {
    const depo = bellekDepolar(kucukSatirlar());
    await expect(
      depo.islem(async () => {
        throw new Error('patladı');
      }),
    ).rejects.toThrow('patladı');
    expect((await depo.kuralSeti.satirlari()).kategoriler).toHaveLength(2);
  });
});
