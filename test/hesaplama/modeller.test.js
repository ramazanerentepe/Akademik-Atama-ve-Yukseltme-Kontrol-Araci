// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { test, expect } from 'vitest';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { Rapor } from '../../frontend/js/hesaplama/modeller/Rapor.js';
import { FaaliyetHatasi } from '../../frontend/js/hesaplama/hatalar.js';

test('Faaliyet varsayılanları ve kategori', () => {
  const f = Faaliyet.olustur({ id: 'f1', kod: 'A-1a', tarih: '2024-03-14' });
  expect(f.kategori).toBe('A');
  expect(f.yazarSayisi).toBe(1);
  expect(f.miktar).toBe(1);
  expect(f.tarih).toEqual(new Date('2024-03-14'));
});
test('Faaliyet: sıra yazar sayısından büyükse FaaliyetHatasi', () => {
  expect(() => Faaliyet.olustur({ id: 'f', kod: 'A-1a', yazarSayisi: 2, yazarSirasi: 3 })).toThrow(FaaliyetHatasi);
});
test('Faaliyet: geçersiz tarih, eksik id/kod, negatif miktar FaaliyetHatasi', () => {
  expect(() => Faaliyet.olustur({ id: 'f', kod: 'A-1a', tarih: 'abc' })).toThrow(FaaliyetHatasi);
  expect(() => Faaliyet.olustur({ kod: 'A-1a' })).toThrow(FaaliyetHatasi);
  expect(() => Faaliyet.olustur({ id: 'f' })).toThrow(FaaliyetHatasi);
  expect(() => Faaliyet.olustur({ id: 'f', kod: 'A-1a', miktar: -1 })).toThrow(FaaliyetHatasi);
});
test('Faaliyet: hata mesajı id içerir', () => {
  expect(() => Faaliyet.olustur({ id: 'xyz', kod: 'A-1a', miktar: -1 })).toThrow(/xyz/);
});
test('sonrasindaMi katıdır ve null güvenlidir', () => {
  const f = Faaliyet.olustur({ id: 'f', kod: 'A-1a', tarih: '2020-01-01' });
  expect(f.sonrasindaMi(new Date('2020-01-01'))).toBe(false);
  expect(f.sonrasindaMi(new Date('2019-12-31'))).toBe(true);
  expect(f.sonrasindaMi(null)).toBe(false);
});
test('Aday beyan ve sinirTarihi', () => {
  const a = Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01', beyanlar: { DIL_PUANI: 72 } });
  expect(a.beyan('DIL_PUANI')).toBe(72);
  expect(a.beyan('YOK')).toBeUndefined();
  expect(a.sinirTarihi('docentlik')).toBeNull();
  expect(a.sinirTarihi('doktora')).toEqual(new Date('2018-06-01'));
  expect(() => a.sinirTarihi('x')).toThrow(Error);
});
test('Aday sonAtamaTarihi: isteğe bağlı, tarihCoz ile çözülür, sinirTarihi(sonAtama) döner', () => {
  const a = Aday.olustur({ kadro: 'DR_OGR_YENIDEN', temelAlan: 'MUH', sonAtamaTarihi: '2023-09-01' });
  expect(a.sonAtamaTarihi).toEqual(new Date('2023-09-01'));
  expect(a.sinirTarihi('sonAtama')).toEqual(new Date('2023-09-01'));
  expect(Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH' }).sinirTarihi('sonAtama')).toBeNull();
  expect(Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', sonAtamaTarihi: '' }).sonAtamaTarihi).toBeNull();
  expect(() => Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', sonAtamaTarihi: '2023-13-01' }))
    .toThrow(/sonAtamaTarihi/);
});
test('PuanliFaaliyet.kirp yalnız düşürür ve not ekler', () => {
  const pf = new PuanliFaaliyet(Faaliyet.olustur({ id: 'f', kod: 'G-1' }), 180);
  pf.kirp(130, 'atıf tavanı');
  pf.kirp(150, 'yükseltme denemesi');
  expect(pf.puan).toBe(130);
  expect(pf.hamPuan).toBe(180);
  expect(pf.notlar).toEqual(['atıf tavanı']);
  expect(pf.kategori).toBe('G');
});

test('Faaliyet: boş metin tarih tarihsiz sayılır, geçersiz tarih id ile FaaliyetHatasi', () => {
  expect(Faaliyet.olustur({ id: 'f', kod: 'A-1a', tarih: '' }).tarih).toBeNull();
  expect(() => Faaliyet.olustur({ id: 'xyz', kod: 'A-1a', tarih: '2020-13-45' })).toThrow(/xyz/);
});
test('Faaliyet: metin olmayan id ile eksik id farklı mesaj verir', () => {
  expect(() => Faaliyet.olustur({ id: 5, kod: 'A-1a' })).toThrow('Faaliyet id metin olmalı');
  expect(() => Faaliyet.olustur({ kod: 'A-1a' })).toThrow('Faaliyet id eksik');
});
test('Aday: boş metin tarih null olur, geçersiz tarih alan adıyla Error fırlatır', () => {
  const a = Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', docentlikTarihi: '' });
  expect(a.docentlikTarihi).toBeNull();
  expect(() => Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-13-01' }))
    .toThrow(/doktoraTarihi/);
});
test('Aday: kadro ya da temelAlan eksikse Error fırlatır', () => {
  expect(() => Aday.olustur({ temelAlan: 'MUH' })).toThrow(/kadro/);
  expect(() => Aday.olustur({ kadro: 'DOCENT', temelAlan: '' })).toThrow(/temelAlan/);
  expect(() => Aday.olustur({ kadro: 5, temelAlan: 'MUH' })).toThrow(/kadro/);
});
test('Aday: varsayılan başvuru tarihi UTC gece yarısıdır', () => {
  const a = Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH' });
  expect(a.basvuruTarihi.getTime() % 86400000).toBe(0);
});
test('Rapor: koşul sonucu yoksa tumuSaglandi false', () => {
  const r = new Rapor({ kosulSonuclari: [], liste: [], uyarilar: [], kuralSeti: { id: 1, versiyon: 'v1' } });
  expect(r.tumuSaglandi).toBe(false);
});

test('Faaliyet: başlık ve isteğe bağlı eser kimliği metin olarak taşınır, eksikse boş metin', () => {
  const f = Faaliyet.olustur({ id: 'f1', kod: 'A-1a', baslik: 'Bir makale', eserKimligi: '10.1/x' });
  expect([f.baslik, f.eserKimligi]).toEqual(['Bir makale', '10.1/x']);
  const g = Faaliyet.olustur({ id: 'f2', kod: 'A-1a' });
  expect([g.baslik, g.eserKimligi]).toEqual(['', '']);
  const h = Faaliyet.olustur({ id: 'f3', kod: 'A-1a', baslik: 5, eserKimligi: { x: 1 } });
  expect([h.baslik, h.eserKimligi]).toEqual(['', '']);
});
