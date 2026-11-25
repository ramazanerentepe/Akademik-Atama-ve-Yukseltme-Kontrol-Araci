// @ts-check
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { KuralSeti } from '@akademik-puan/hesaplama';
import { uygulamaOlustur } from '../src/uygulama.js';
import { bellekDepo } from '../src/depo/bellekDepo.js';
import { prismaDepo } from '../src/depo/prismaDepo.js';
import { kuralSetiJsonu } from '../src/servisler/kuralSetiDonusturucu.js';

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
    const res = await request(uygulamaOlustur({ depo: bellekDepo(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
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
    const res = await request(uygulamaOlustur({ depo: bellekDepo(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
    expect(res.body.faaliyetTurleri.map((/** @type {any} */ t) => t.kod)).toEqual(['A-1a']);
  });

  test('dönen JSON hesaplama paketinde KuralSeti.jsondanOlustur ile kurulur', async () => {
    const res = await request(uygulamaOlustur({ depo: bellekDepo(kucukSatirlar()), ayarlar })).get('/api/kural-seti');
    const ks = KuralSeti.jsondanOlustur(res.body);
    expect(ks.faaliyetTuru('A-1a')?.puan('Q1')).toBe(90);
    expect(ks.faaliyetTuru('B-1')).toBeNull();
  });

  test('depo erişilemezse 503', async () => {
    const depo = bellekDepo(kucukSatirlar(), { hataVer: true });
    const res = await request(uygulamaOlustur({ depo, ayarlar })).get('/api/kural-seti');
    expect(res.status).toBe(503);
    expect(res.body.hata).toBe('Veritabanına ulaşılamıyor');
  });
});

describe('kuralSetiJsonu', () => {
  test('Prisma Decimal benzeri nesneleri sayıya çevirir, null korunur', () => {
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

describe('bellekDepo.islem', () => {
  test('hata olursa değişiklikleri geri alır ve hatayı yeniden fırlatır', async () => {
    const depo = bellekDepo(kucukSatirlar());
    await expect(
      depo.islem(async () => {
        throw new Error('patladı');
      }),
    ).rejects.toThrow('patladı');
    expect((await depo.kuralSetiSatirlari()).kategoriler).toHaveLength(2);
  });
});

describe('prismaDepo', () => {
  test('P1001 hatasını 503 HttpHatasi’na çevirir', async () => {
    const hata = Object.assign(new Error('bağlanılamadı'), { code: 'P1001' });
    const prisma = { kuralSeti: { findFirst: async () => { throw hata; } } };
    await expect(prismaDepo(prisma).kuralSetiSatirlari()).rejects.toMatchObject({
      name: 'HttpHatasi', durum: 503, message: 'Veritabanına ulaşılamıyor',
    });
  });

  test('puanSecenekleri satırlarını secenekler olarak döndürür', async () => {
    const bos = { findMany: async () => [] };
    const prisma = {
      kuralSeti: { findFirst: async () => ({ id: 1 }) },
      kategori: bos, yazarCarpani: bos, tavan: bos, kosul: bos, baslicaEserKurali: bos,
      faaliyetTuru: { findMany: async () => [{ id: 7, puanSecenekleri: [{ id: 1 }] }] },
    };
    const satirlar = await prismaDepo(prisma).kuralSetiSatirlari();
    expect(satirlar.faaliyetTurleri[0]).toEqual({ id: 7, secenekler: [{ id: 1 }] });
  });
});
