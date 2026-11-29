// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { test, expect } from 'vitest';
import { yuvarla, sayiYaz, ikiHane } from '../../frontend/js/hesaplama/sayi.js';

test('yuvarla iki haneye yuvarlar', () => {
  expect(yuvarla(0.1 + 0.2)).toBe(0.3);
  expect(yuvarla(12.345)).toBe(12.35);
});
test('sayiYaz', () => {
  expect(sayiYaz(352)).toBe('352');
  expect(sayiYaz(118.5)).toBe('118,5');
  expect(sayiYaz(12.345)).toBe('12,35');
});
test('ikiHane', () => {
  expect(ikiHane(0.5)).toBe('0,50');
  expect(ikiHane(3)).toBe('3,00');
});
