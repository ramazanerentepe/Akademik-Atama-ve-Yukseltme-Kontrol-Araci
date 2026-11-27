import { describe, expect, it } from 'vitest';
import { sifreHatasi } from '../src/sayfalar/admin/sifreKurali.js';

describe('sifreHatasi', () => {
  it('kısa şifreyi reddeder', () => {
    expect(sifreHatasi('abc123')).toBe('Şifre en az 12 karakter olmalı');
    expect(sifreHatasi('abcdefghij1')).toBe('Şifre en az 12 karakter olmalı');
  });
  it('200 karakterden uzunu reddeder, 200 karakteri kabul eder', () => {
    expect(sifreHatasi('a1'.repeat(101))).toBe('Şifre en fazla 200 karakter olabilir');
  });
  it('72 baytı aşan şifreyi reddeder; Türkçe karakter 2 bayt sayılır', () => {
    const mesaj = 'Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)';
    expect(sifreHatasi('a1'.repeat(36))).toBeNull();
    expect(sifreHatasi('a1'.repeat(36) + 'a')).toBe(mesaj);
    expect(sifreHatasi('ç1'.repeat(25))).toBe(mesaj); // 50 karakter, 75 bayt
    expect(sifreHatasi('ç1'.repeat(24))).toBeNull(); // 48 karakter, 72 bayt
  });
  it('kural sırası: karakter sayısı, 200, bayt, harf/rakam', () => {
    expect(sifreHatasi('ç'.repeat(40))).toBe('Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)');
  });
  it('harf ya da rakam eksikse reddeder', () => {
    expect(sifreHatasi('abcdefghijklm')).toBe('Şifre en az bir harf ve bir rakam içermeli');
    expect(sifreHatasi('1234567890123')).toBe('Şifre en az bir harf ve bir rakam içermeli');
    expect(sifreHatasi('!!!!!!!!!!!!!')).toBe('Şifre en az bir harf ve bir rakam içermeli');
  });
  it('Türkçe harfleri harf sayar', () => {
    expect(sifreHatasi('çğıöşü123456')).toBeNull();
  });
  it('e-postayla aynı şifreyi büyük/küçük harf duyarsız reddeder', () => {
    expect(sifreHatasi('Admin12345678@ktun.tr', 'admin12345678@KTUN.tr')).toBe('Şifre e-posta adresiyle aynı olamaz');
    expect(sifreHatasi('Admin12345678@ktun.tr', 'baska@ktun.tr')).toBeNull();
  });
  it('kurala uyan şifre için null döner', () => {
    expect(sifreHatasi('GucluSifre2026x')).toBeNull();
  });
});
