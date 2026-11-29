// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { describe, expect, test } from 'vitest';
import { sifreHatasi } from '../src/services/sifreKurali.js';

describe('sifreHatasi', () => {
  test('kurala uyan şifre için null döner', () => {
    expect(sifreHatasi('abcdefghij12', 'a@x.com')).toBeNull();
    expect(sifreHatasi('Parola-Güçlü-2026')).toBeNull();
  });

  test('12 karakterden kısa şifre reddedilir, tam 12 kabul edilir', () => {
    expect(sifreHatasi('abcdefghi12')).toBe('Şifre en az 12 karakter olmalı');
    expect(sifreHatasi('abcdefghij12')).toBeNull();
  });

  test('200 karakterden uzun şifre reddedilir (karakter sınırı bayt sınırından önce denetlenir)', () => {
    expect(sifreHatasi('a1' + 'x'.repeat(199))).toBe('Şifre en fazla 200 karakter olabilir');
  });

  test('72 bayttan uzun şifre reddedilir, tam 72 bayt kabul edilir', () => {
    const ileti = 'Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)';
    expect(sifreHatasi('a1' + 'x'.repeat(70))).toBeNull();
    expect(sifreHatasi('a1' + 'x'.repeat(71))).toBe(ileti);
  });

  test('Türkçe karakterler 2 bayt sayılır', () => {
    const ileti = 'Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)';
    // 1 rakam + 35 "ş" (70 bayt) = 71 bayt, 36 karakter
    expect(sifreHatasi('1' + 'ş'.repeat(35))).toBeNull();
    // 1 rakam + 36 "ş" = 73 bayt
    expect(sifreHatasi('1' + 'ş'.repeat(36))).toBe(ileti);
    // 36 karakterlik şifre ASCII ile geçerken Türkçe ile bayt sınırını aşar
    expect(sifreHatasi('ş'.repeat(36) + '1')).toBe(ileti);
  });

  test('harf ya da rakam eksikse reddedilir', () => {
    const ileti = 'Şifre en az bir harf ve bir rakam içermeli';
    expect(sifreHatasi('abcdefghijkl')).toBe(ileti);
    expect(sifreHatasi('123456789012')).toBe(ileti);
    expect(sifreHatasi('!!!!!!!!!!!!')).toBe(ileti);
  });

  test('Türkçe harfler harf sayılır', () => {
    expect(sifreHatasi('çğıöşü1çğıöşü')).toBeNull();
    expect(sifreHatasi('ÇĞİÖŞÜ1ÇĞİÖŞÜ')).toBeNull();
  });

  test('e-postayla aynı şifre büyük/küçük harf duyarsız reddedilir', () => {
    const ileti = 'Şifre e-posta adresiyle aynı olamaz';
    expect(sifreHatasi('yonetici2026@ornek.com', 'yonetici2026@ornek.com')).toBe(ileti);
    expect(sifreHatasi('YONETICI2026@Ornek.com', 'yonetici2026@ornek.com')).toBe(ileti);
  });

  test('metin olmayan değer reddedilir', () => {
    // @ts-expect-error bilerek yanlış tür
    expect(sifreHatasi(undefined)).toBe('Şifre en az 12 karakter olmalı');
  });
});
