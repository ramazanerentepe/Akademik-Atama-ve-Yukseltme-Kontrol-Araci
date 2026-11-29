// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { HesaplamaMotoru, KuralSeti } from '../src/utils/hesaplama.js';
import { uygulamaOlustur } from '../src/app.js';
import { kuralSetiniDogrula } from '../src/services/kuralSetiDogrulayici.js';
import { kuralSetiJsonu } from '../src/services/kuralSetiDonusturucu.js';
import { seedDepolar } from './yardimcilar/seedDepolar.js';

// Beyana dayalı kurallar: mükerrer eser / atıf (tavanlar), C-2 (BKCI, Scopus) süzgeci (koşullar) ve
// başlıca eser seçenekleri (Madde 6). Yeni veri yapıları API'den olduğu gibi dönmeli, yönetim panelinin
// yapı korumasıyla uyumlu olmalı ve gerçek kural setiyle motorda beklenen sonucu vermelidir.

const ayarlar = { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' };
const token = jwt.sign({ sub: 1, eposta: 'admin@x.com', sv: 0 }, ayarlar.jwtGizli, { algorithm: 'HS256' });
const KORUMA = 'Bu alan panelden değiştirilemez';

function yeni() {
  const depo = seedDepolar();
  const app = uygulamaOlustur({ depolar: depo, ayarlar });
  return {
    app,
    /** @param {string} yol @param {any} govde */
    patch: (yol, govde) => request(app).patch(yol).set('Authorization', `Bearer ${token}`).send(govde),
    herkeseAcik: async () => (await request(app).get('/api/kural-seti')).body,
  };
}

async function seedKuralSeti() {
  return KuralSeti.jsondanOlustur(kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari()));
}

describe('API: yeni veri yapıları', () => {
  test('mükerrer eser ve atıf kuralları, C-2 süzgeci ve yeni başlıca eser seçenekleri herkese açık kural setinde döner', async () => {
    const ks = await yeni().herkeseAcik();
    const tipler = ks.tavanlar.map((/** @type {any} */ t) => t.tip);
    expect(tipler).toEqual(expect.arrayContaining(['MUKERRER_ESER', 'MUKERRER_ATIF']));
    const eser = ks.tavanlar.find((/** @type {any} */ t) => t.tip === 'MUKERRER_ESER');
    expect(eser.kapsam.kategoriler).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(eser.parametreler).toEqual({});

    const k11b = ks.kosullar.find((/** @type {any} */ k) => k.maddeNo === '11b');
    expect(k11b.parametreler.ozellikSuzgeci).toEqual({ 'C-2': { secenek: ['bkciScopus'] } });
    expect(k11b.aciklama).toContain('C-2 (BKCI, Scopus)');
    const k14c = ks.kosullar.find((/** @type {any} */ k) => k.maddeNo === '14c');
    expect(k14c.parametreler.ikame.ozellikSuzgeci).toEqual({ 'C-2': { secenek: ['bkciScopus'] } });

    const patentler = ks.baslicaEserKurallari.filter((/** @type {any} */ r) => r.faaliyetKodlari.includes('L-1'));
    expect(patentler).toHaveLength(8);
    expect(patentler.map((/** @type {any} */ r) => r.gerekliAdet).sort()).toEqual([2, 2, 2, 2, null, null, null, null]);
    expect(ks.baslicaEserKurallari.filter((/** @type {any} */ r) => r.sartlar.herhangiBiri?.includes('ilkYazar'))
      .map((/** @type {any} */ r) => r.temelAlan)).toEqual(['MIM_SOS_SAG', 'MIM_SOS_SAG']);
  });
});

describe('yönetim paneli yapı koruması', () => {
  test('C-2 süzgeçli koşulda sayısal yaprak (adet) değişir, süzgeç korunur', async () => {
    const t = yeni();
    const k11b = (await t.herkeseAcik()).kosullar.find((/** @type {any} */ k) => k.maddeNo === '11b');
    const res = await t.patch(`/api/admin/kosullar/${k11b.id}`, { parametreler: { adet: 2 } });
    expect(res.status).toBe(200);
    const sonra = res.body.kosullar.find((/** @type {any} */ k) => k.id === k11b.id);
    expect(sonra.parametreler.adet).toBe(2);
    expect(sonra.parametreler.ozellikSuzgeci).toEqual({ 'C-2': { secenek: ['bkciScopus'] } });
  });

  test('süzgeç listesi panelden değiştirilemez; mükerrer kurala anahtar eklenemez', async () => {
    const t = yeni();
    const ks = await t.herkeseAcik();
    const k11b = ks.kosullar.find((/** @type {any} */ k) => k.maddeNo === '11b');
    const r1 = await t.patch(`/api/admin/kosullar/${k11b.id}`, {
      parametreler: { ozellikSuzgeci: { 'C-2': { secenek: ['ecmPqecJstorDoab'] } } },
    });
    expect(r1.status).toBe(400);
    expect(r1.body.hata).toBe(KORUMA);
    const eser = ks.tavanlar.find((/** @type {any} */ x) => x.tip === 'MUKERRER_ESER');
    const r2 = await t.patch(`/api/admin/tavanlar/${eser.id}`, { parametreler: { maxAdet: 2 } });
    expect(r2.status).toBe(400);
    expect(r2.body.hata).toBe(KORUMA);
  });

  test('doğrulayıcı bozuk süzgeç tanımını reddeder', async () => {
    const json = kuralSetiJsonu(await seedDepolar().kuralSeti.satirlari());
    expect(() => kuralSetiniDogrula(json)).not.toThrow();
    const bozuk = structuredClone(json);
    bozuk.kosullar.find((/** @type {any} */ k) => k.maddeNo === '11b').parametreler.ozellikSuzgeci = { 'C-2': 'bkciScopus' };
    expect(() => kuralSetiniDogrula(bozuk)).toThrow('Değişiklik kural setini bozuyor');
  });
});

describe('gerçek kural setiyle motor', () => {
  const doc = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-01-01', docentlikTarihi: null, basvuruTarihi: '2027-05-01' };

  test('aynı başlıklı makale ve bildiri: yalnız yüksek puanlısı sayılır', async () => {
    const r = new HesaplamaMotoru(await seedKuralSeti()).calistir([
      { id: 'b', kod: 'B-1', secenek: 'tamMetin', baslik: 'Akıllı Şebekeler', tarih: '2020-01-01' },
      { id: 'a', kod: 'A-1b', baslik: 'akıllı şebekeler', tarih: '2021-01-01' },
    ], doc).toJSON();
    expect(r.faaliyetler.map((/** @type {any} */ f) => f.id)).toEqual(['a']);
    expect(r.uyarilar).toEqual([expect.objectContaining({ faaliyetId: 'b', tur: 'MUKERRER_ESER', ilgiliId: 'a' })]);
  });

  test('aynı yayından aynı esere atıf iki kayıtta: bir kez sayılır', async () => {
    const r = new HesaplamaMotoru(await seedKuralSeti()).calistir([
      { id: 'g1', kod: 'G-1', secenek: 'standart', baslik: 'Makalem', miktar: 2, ozellikler: { atifYapanYayin: 'X Dergisi 2024' } },
      { id: 'g2', kod: 'G-2', secenek: 'standart', baslik: 'Makalem', miktar: 1, ozellikler: { atifYapanYayin: 'x dergisi 2024' } },
    ], doc).toJSON();
    expect(r.faaliyetler).toEqual([expect.objectContaining({ id: 'g1', hamPuan: 6, puan: 3 })]);
    expect(r.uyarilar.map((/** @type {any} */ u) => [u.faaliyetId, u.tur])).toEqual([['g2', 'MUKERRER_ATIF']]);
  });

  test('11b: yalnız BKCI / Scopus beyanlı C-2 sayılır', async () => {
    const ks = await seedKuralSeti();
    const kosul = (/** @type {string} */ secenek) => new HesaplamaMotoru(ks).calistir([
      { id: 'c', kod: 'C-2', secenek, baslik: 'Bölüm', tarih: '2020-01-01' },
    ], doc).toJSON().kosulSonuclari.find((/** @type {any} */ k) => k.maddeNo === '11b');
    expect(kosul('bkciScopus')).toMatchObject({ saglandi: true, kullanilanlar: ['c'] });
    expect(kosul('ecmPqecJstorDoab')).toMatchObject({ saglandi: false, mevcut: 0 });
  });

  test('9a (Dr. Mühendislik): tescilli tek isimli patent başlıca eser olur, başvuru aşamasındaki olmaz', async () => {
    const ks = await seedKuralSeti();
    const dr = { kadro: 'DR_OGR_UYESI', temelAlan: 'MUH', doktoraTarihi: '2015-01-01', basvuruTarihi: '2027-05-01' };
    const kosul = (/** @type {string} */ durum) => new HesaplamaMotoru(ks).calistir([
      { id: 'p', kod: 'L-2', secenek: 'patent', baslik: 'Buluş', baslicaEser: true, ozellikler: { durum, tekIsimli: true } },
    ], dr).toJSON().kosulSonuclari.find((/** @type {any} */ k) => k.maddeNo === '9a');
    expect(kosul('tescil').saglandi).toBe(true);
    expect(kosul('basvuru')).toMatchObject({ saglandi: false });
    expect(kosul('basvuru').detay.uymayanlar[0].nedenler).toEqual(['durum beyanı bu koşulda sayılmıyor']);
  });

  test('12a (Doçent MİM): ilk sıradaki yazar beyanı ve 3 adet A-3b / D-1 başlıca eseri sağlar', async () => {
    const ks = await seedKuralSeti();
    const mim = { ...doc, temelAlan: 'MIM_SOS_SAG' };
    const k12a = (/** @type {any[]} */ f) => new HesaplamaMotoru(ks).calistir(f, mim).toJSON()
      .kosulSonuclari.find((/** @type {any} */ k) => k.maddeNo === '12a');
    const makale = (/** @type {string} */ id, /** @type {number} */ yazarSirasi) => ({
      id, kod: 'A-1b', baslik: `Makale ${id}`, tarih: '2020-01-01', yazarSayisi: 3, yazarSirasi, baslicaEser: true,
    });
    expect(k12a([makale('a', 1), makale('b', 1)]).saglandi).toBe(true);
    expect(k12a([makale('a', 1), makale('b', 2)]).saglandi).toBe(false);
    const a3b = (/** @type {string} */ id) => ({ id, kod: 'A-3b', baslik: `A3b ${id}`, tarih: '2020-01-01', baslicaEser: true });
    expect(k12a([a3b('x'), a3b('y')])).toMatchObject({ saglandi: false, gerekli: 3, mevcut: 2 });
    expect(k12a([a3b('x'), a3b('y'), a3b('z')])).toMatchObject({ saglandi: true, gerekli: 3, mevcut: 3 });
  });
});
