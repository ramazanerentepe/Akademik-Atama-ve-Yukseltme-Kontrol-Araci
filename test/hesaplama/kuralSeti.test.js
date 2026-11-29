// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { FaaliyetTuru } from '../../frontend/js/hesaplama/modeller/FaaliyetTuru.js';
import { KuralSeti } from '../../frontend/js/hesaplama/modeller/KuralSeti.js';
import { OransalTavan } from '../../frontend/js/hesaplama/tavan/OransalTavan.js';
import { FaaliyetHatasi } from '../../frontend/js/hesaplama/hatalar.js';
import { ornekKuralSetiJson } from './yardimcilar/ornekKuralSeti.js';

const ks = KuralSeti.jsondanOlustur(ornekKuralSetiJson());

describe('KuralSeti', () => {
  test('spec 5.1 puanlama senaryoları gerçek kural setiyle', () => {
    const hesapla = (v) => {
      const f = Faaliyet.olustur(v);
      return ks.faaliyetTuru(f.kod).yontem.hesapla(f, ks);
    };
    expect(hesapla({ id: '1', kod: 'E-3', secenek: 'tamMetin', yazarSayisi: 4, yazarSirasi: 2 })).toBe(2.4);
    expect(hesapla({ id: '2', kod: 'E-3', secenek: 'tamMetin', yazarSayisi: 3, yazarSirasi: 1 })).toBe(4.5);
    expect(hesapla({ id: '3', kod: 'F-1', yazarSayisi: 2 })).toBe(10);
    expect(hesapla({ id: '4', kod: 'F-1', ozellikler: { yeniBaski: true } })).toBe(10);
    expect(hesapla({ id: '5', kod: 'K-3', ozellikler: { rol: 'arastirmaci' } })).toBe(45);
    expect(hesapla({ id: '6', kod: 'L-2', secenek: 'ulusal', ozellikler: { durum: 'basvuru' } })).toBe(20);
  });

  test('alanlar ve tarih', () => {
    expect(ks.id).toBe(1);
    expect(ks.versiyon).toBe('v1');
    expect(ks.yururlukTarihi).toBeInstanceOf(Date);
    expect(ks.tavanlar).toEqual([]);
  });

  test('ek1Carpani aralık araması: Tablo 3 değerleri', () => {
    expect(ks.ek1Carpani(1, 1)).toBe(1);
    expect(ks.ek1Carpani(2, 1)).toBe(0.95);
    expect(ks.ek1Carpani(2, 2)).toBe(0.75);
    expect(ks.ek1Carpani(4, 2)).toBe(0.4);
    expect(ks.ek1Carpani(10, 10)).toBe(0.16);
    expect(ks.ek1Carpani(50, 1)).toBe(0.15);
    expect(ks.ek1Carpani(50, 7)).toBe(0.05);
  });

  test('ek1Carpani tanımsız hücrede FaaliyetHatasi verir', () => {
    const json = ornekKuralSetiJson();
    json.yazarCarpanlari.find((c) => c.yazarSayisiMin === 2).digerleri = null;
    json.yazarCarpanlari = json.yazarCarpanlari.filter((c) => c.yazarSayisiMin !== 11);
    const k = KuralSeti.jsondanOlustur(json);
    expect(() => k.ek1Carpani(2, 2)).toThrow('Ek-1 çarpanı tanımsız: 2 yazar, 2. sıra');
    expect(() => k.ek1Carpani(50, 1)).toThrow(FaaliyetHatasi);
  });

  test('ek1Carpani üst sınırı null olan satır sonsuza kadar kapsar', () => {
    expect(ks.ek1Carpani(100, 1)).toBe(0.1);
    expect(ks.ek1Carpani(500, 7)).toBe(0.01);
  });

  test('faaliyetTuru tanımsız kod için null döner', () => {
    expect(ks.faaliyetTuru('Z-9')).toBeNull();
  });

  test('ornekKuralSetiJson her çağrıda yeni kopya verir', () => {
    const a = ornekKuralSetiJson();
    a.faaliyetTurleri.length = 0;
    expect(ornekKuralSetiJson().faaliyetTurleri.length).toBeGreaterThan(0);
  });
});

describe('FaaliyetTuru.puan', () => {
  test('A-1a seçenek verilmezse FaaliyetHatasi (iki seçenek var)', () => {
    expect(() => ks.faaliyetTuru('A-1a').puan(null)).toThrow('A-1a için seçenek gerekli');
    expect(ks.faaliyetTuru('A-1a').puan('Q1')).toBe(90);
  });

  test('tanımsız seçenek hata verir', () => {
    expect(() => ks.faaliyetTuru('A-1a').puan('x')).toThrow('A-1a için tanımsız seçenek: x');
  });

  test('tek seçenekli tür seçeneksiz puan verir', () => {
    expect(ks.faaliyetTuru('G-1').puan(null)).toBe(3);
  });

  test('FaaliyetTuru doğrudan kurulabilir', () => {
    const t = new FaaliyetTuru({ kod: 'X-1', ad: 'x', kategori: 'X', yontem: null, secenekler: [] });
    expect(() => t.puan(null)).toThrow(FaaliyetHatasi);
  });
});

describe('KuralSeti tavanlar ve toplamEsik', () => {
  test('toplamEsik referansToplam koşulundan okunur', () => {
    const json = ornekKuralSetiJson();
    json.kosullar.push({ id: 8, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11h', sira: 8,
      tip: 'MIN_PUAN', parametreler: { esik: 650 }, tuketir: false, referansToplam: true });
    const ks = KuralSeti.jsondanOlustur(json);
    expect(ks.toplamEsik('DOCENT', 'MUH')).toBe(650);
    expect(ks.toplamEsik('PROFESOR', 'MUH')).toBeNull();
  });

  test('temelAlan null kayıt tüm alanlara uyar, referansToplam olmayan yok sayılır', () => {
    const json = ornekKuralSetiJson();
    json.kosullar.push(
      { id: 1, kadro: 'DOCENT', temelAlan: null, tip: 'MIN_PUAN', parametreler: { esik: 111 }, referansToplam: false },
      { id: 2, kadro: 'DOCENT', temelAlan: null, tip: 'MIN_PUAN', parametreler: { esik: 500 }, referansToplam: true },
    );
    const ks = KuralSeti.jsondanOlustur(json);
    expect(ks.toplamEsik('DOCENT', 'SOSYAL')).toBe(500);
  });

  test('tavanlar JSON kayıtlarından kurulur', () => {
    const json = ornekKuralSetiJson();
    json.tavanlar.push({ tip: 'ORANSAL', kapsam: { kategoriler: ['G'] }, parametreler: { oran: 0.2 }, kadro: null, aciklama: 'Atıf' });
    const ks = KuralSeti.jsondanOlustur(json);
    expect(ks.tavanlar).toHaveLength(1);
    expect(ks.tavanlar[0]).toBeInstanceOf(OransalTavan);
  });
});
