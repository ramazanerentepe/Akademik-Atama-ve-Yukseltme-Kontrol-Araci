// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { uygulamaOlustur } from '../src/app.js';
import '../src/utils/zodTurkce.js';
import { bellekDepolar } from './yardimcilar/bellekDepolar.js';

/**
 * @param {import('zod').ZodTypeAny} sema
 * @param {unknown} deger
 * @returns {string[]}
 */
const mesajlar = (sema, deger) => {
  const sonuc = sema.safeParse(deger);
  return sonuc.success ? [] : sonuc.error.issues.map((i) => i.message);
};

describe('Zod Türkçe hata haritası', () => {
  test('sayı sınırları', () => {
    expect(mesajlar(z.number().max(1), 2)).toEqual(['1 ya da daha küçük olmalı']);
    expect(mesajlar(z.number().min(0), -1)).toEqual(['0 ya da daha büyük olmalı']);
    expect(mesajlar(z.number().gt(0), 0)).toEqual(['0 değerinden büyük olmalı']);
    expect(mesajlar(z.number().int(), 1.5)).toEqual(['tam sayı bekleniyordu, ondalıklı sayı alındı']);
  });

  test('metin ve liste uzunlukları', () => {
    expect(mesajlar(z.string().min(3), 'a')).toEqual(['En az 3 karakter olmalı']);
    expect(mesajlar(z.string().max(2), 'abc')).toEqual(['En fazla 2 karakter olmalı']);
    expect(mesajlar(z.string().length(4), 'abc')).toEqual(['Tam olarak 4 karakter olmalı']);
    expect(mesajlar(z.array(z.number()).min(1), [])).toEqual(['En az 1 öğe olmalı']);
    expect(mesajlar(z.array(z.number()).max(1), [1, 2])).toEqual(['En fazla 1 öğe olmalı']);
  });

  test('tür uyuşmazlığı ve eksik alan', () => {
    expect(mesajlar(z.string(), 5)).toEqual(['metin bekleniyordu, sayı alındı']);
    expect(mesajlar(z.number(), 'x')).toEqual(['sayı bekleniyordu, metin alındı']);
    expect(mesajlar(z.boolean(), null)).toEqual(['doğru/yanlış değeri bekleniyordu, boş değer alındı']);
    expect(mesajlar(z.object({ ad: z.string() }), {})).toEqual(['Bu alan zorunludur']);
    expect(mesajlar(z.array(z.string()), {})).toEqual(['liste bekleniyordu, nesne alındı']);
  });

  test('e-posta, tanınmayan alan, seçenek ve özel doğrulama', () => {
    expect(mesajlar(z.string().email(), 'x')).toEqual(['Geçerli bir e-posta adresi girin']);
    expect(mesajlar(z.string().url(), 'x')).toEqual(['Geçerli bir URL girin']);
    expect(mesajlar(z.string().regex(/^a$/), 'b')).toEqual(['Geçersiz biçim']);
    expect(mesajlar(z.object({ a: z.number() }).strict(), { a: 1, b: 2, c: 3 })).toEqual(['Tanınmayan alan: "b", "c"']);
    expect(mesajlar(z.enum(['a', 'b']), 'c')).toEqual(['Geçersiz değer, olabilecek değerler: "a", "b"']);
    expect(mesajlar(z.literal('x'), 'y')).toEqual(['Geçersiz değer, beklenen: "x"']);
    expect(mesajlar(z.union([z.string(), z.number()]), true)).toEqual(['Geçersiz değer']);
    expect(mesajlar(z.number().refine(() => false), 1)).toEqual(['Geçersiz değer']);
    expect(mesajlar(z.number().multipleOf(5), 3)).toEqual(['5 sayısının katı olmalı']);
  });

  test('açıkça yazılmış özel mesajlar korunur', () => {
    expect(mesajlar(z.number().refine(() => false, { message: 'En fazla iki ondalık basamak' }), 1)).toEqual(['En fazla iki ondalık basamak']);
    expect(mesajlar(z.string().min(5, 'Çok kısa'), 'a')).toEqual(['Çok kısa']);
    expect(mesajlar(z.object({ a: z.number() }).refine(() => false, { message: 'En az bir alan gönderilmelidir' }), { a: 1 })).toEqual([
      'En az bir alan gönderilmelidir',
    ]);
  });
});

describe('HTTP yanıtında Türkçe ayrıntı', () => {
  test('hata yanıt şekli ({ hata, ayrinti }) korunur, ayrıntı mesajları Türkçedir', async () => {
    const depo = bellekDepolar({
      adminler: [{ id: 1, adSoyad: 'Ali', eposta: 'ali@x.com', sifreHash: await bcrypt.hash('gizli-sifre-1', 4), aktif: true, oturumSurumu: 0, olusturmaTarihi: new Date() }],
    });
    const app = uygulamaOlustur({ depolar: depo, ayarlar: { port: 3001, databaseUrl: 'mysql://x', jwtGizli: 'test-gizli', jwtSure: '8h' } });
    const res = await request(app).post('/api/admin/giris').send({ eposta: 'gecersiz', sifre: '' });
    expect(res.status).toBe(400);
    expect(res.body.hata).toBe('Geçersiz istek');
    expect(Object.keys(res.body).sort()).toEqual(['ayrinti', 'hata']);
    const mesajListesi = res.body.ayrinti.map((/** @type {any} */ a) => a.message).sort();
    expect(mesajListesi).toEqual(['Geçerli bir e-posta adresi girin', 'En az 1 karakter olmalı'].sort());
    expect(res.body.ayrinti[0]).toHaveProperty('path');
    expect(JSON.stringify(res.body)).not.toMatch(/Invalid|Required|Expected|must be/);
  });
});
