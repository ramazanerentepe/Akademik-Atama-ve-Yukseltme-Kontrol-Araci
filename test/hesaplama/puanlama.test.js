// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { PuanlamaYontemi } from '../../frontend/js/hesaplama/puanlama/PuanlamaYontemi.js';
import { YazarCarpanliPuanlama } from '../../frontend/js/hesaplama/puanlama/YazarCarpanliPuanlama.js';
import { YazarSayisinaBolunenPuanlama } from '../../frontend/js/hesaplama/puanlama/YazarSayisinaBolunenPuanlama.js';
import { MiktarliPuanlama } from '../../frontend/js/hesaplama/puanlama/MiktarliPuanlama.js';
import { RolePuanlama } from '../../frontend/js/hesaplama/puanlama/RolePuanlama.js';
import { DurumCarpanliPuanlama } from '../../frontend/js/hesaplama/puanlama/DurumCarpanliPuanlama.js';
import { EkipPuanlama } from '../../frontend/js/hesaplama/puanlama/EkipPuanlama.js';
import { SecenekliPuanlama } from '../../frontend/js/hesaplama/puanlama/SecenekliPuanlama.js';
import { yontemOlustur } from '../../frontend/js/hesaplama/fabrikalar/yontemFabrikasi.js';
import { FaaliyetHatasi } from '../../frontend/js/hesaplama/hatalar.js';

/**
 * Sahte kural seti: faaliyet türü puanları ve Ek-1 çarpanları.
 * `secenek` boşsa `_` anahtarı kullanılır.
 * @param {Object<string, Object<string, number>>} turler
 * @param {Object<string, number>} ek1 "yazarSayisi,sira" anahtarlı çarpanlar
 */
export function sahteKs(turler, ek1 = {}) {
  return {
    faaliyetTuru: (/** @type {string} */ kod) => ({
      puan: (/** @type {string|null} */ secenek) => turler[kod][secenek ?? '_'],
    }),
    ek1Carpani: (/** @type {number} */ n, /** @type {number} */ sira) => ek1[`${n},${sira}`] ?? 1,
  };
}

const ks = sahteKs(
  { 'E-3': { tamMetin: 6 }, 'F-1': { _: 20 }, 'G-1': { _: 3 } },
  { '4,2': 0.5, '3,1': 0.75 },
);

describe('Ek-1, bölme ve miktar yöntemleri', () => {
  test('E-3 poster, 4 yazar, 2. sıra → 6 × 0,50 = 3,00', () => {
    const f = Faaliyet.olustur({ id: '1', kod: 'E-3', secenek: 'tamMetin', yazarSayisi: 4, yazarSirasi: 2 });
    const y = new YazarCarpanliPuanlama();
    expect(y.hesapla(f, ks)).toBe(3);
    expect(y.aciklama(f, ks)).toBe('6 × 0,50 = 3,00');
  });

  test('E-3 poster, 3 yazar, 1. sıra → 4,50', () => {
    const f = Faaliyet.olustur({ id: '1', kod: 'E-3', secenek: 'tamMetin', yazarSayisi: 3, yazarSirasi: 1 });
    expect(new YazarCarpanliPuanlama().hesapla(f, ks)).toBe(4.5);
  });

  test('F-1 ulusal kitap, 2 yazar → 10', () => {
    const f = Faaliyet.olustur({ id: '2', kod: 'F-1', yazarSayisi: 2, yazarSirasi: 1 });
    expect(new YazarSayisinaBolunenPuanlama().hesapla(f, ks)).toBe(10);
  });

  test('F-1 genişletilmiş yeni baskı, tek yazar → 10', () => {
    const f = Faaliyet.olustur({ id: '3', kod: 'F-1', ozellikler: { yeniBaski: true } });
    expect(new YazarSayisinaBolunenPuanlama().hesapla(f, ks)).toBe(10);
  });

  test('yeniBaskiCarpani parametresi varsayılanı değiştirir', () => {
    const f = Faaliyet.olustur({ id: '3', kod: 'F-1', ozellikler: { yeniBaski: true } });
    expect(new YazarSayisinaBolunenPuanlama({ yeniBaskiCarpani: 0.25 }).hesapla(f, ks)).toBe(5);
  });

  test('MiktarliPuanlama taban × miktar', () => {
    const f = Faaliyet.olustur({ id: '4', kod: 'G-1', miktar: 24 });
    expect(new MiktarliPuanlama().hesapla(f, ks)).toBe(72);
  });

  test('MiktarliPuanlama minMiktar varsayılanı yoktur: küçük miktar da puanlanır', () => {
    const y = new MiktarliPuanlama({ birim: 'ay' });
    expect(y.minMiktar).toBeNull();
    expect(y.hesapla(Faaliyet.olustur({ id: '4', kod: 'G-1', miktar: 1 }), ks)).toBe(3);
  });

  test('MiktarliPuanlama minMiktar altında 0 verir ve nedenini açıklar', () => {
    const y = new MiktarliPuanlama({ birim: 'ay', minMiktar: 2 });
    const az = Faaliyet.olustur({ id: '4', kod: 'G-1', miktar: 1 });
    expect(y.hesapla(az, ks)).toBe(0);
    expect(y.aciklama(az, ks)).toBe('en az 2 ay gerekir → 0');
  });

  test('MiktarliPuanlama minMiktar sınırında ve üstünde taban × miktar', () => {
    const y = new MiktarliPuanlama({ birim: 'ay', minMiktar: 2 });
    const sinirda = Faaliyet.olustur({ id: '4', kod: 'G-1', miktar: 2 });
    expect(y.hesapla(sinirda, ks)).toBe(6);
    expect(y.aciklama(sinirda, ks)).toBe('6');
    expect(y.hesapla(Faaliyet.olustur({ id: '4', kod: 'G-1', miktar: 5 }), ks)).toBe(15);
  });

  test('PuanlamaYontemi doğrudan oluşturulamaz', () => {
    expect(() => new PuanlamaYontemi()).toThrow(/soyut/);
  });

  test('soyut hesapla alt sınıfta yazılmazsa hata verir', () => {
    class Eksik extends PuanlamaYontemi {}
    const f = Faaliyet.olustur({ id: '5', kod: 'G-1' });
    expect(() => new Eksik().hesapla(f, ks)).toThrow('Eksik.hesapla() yazılmalı');
  });
});

const ks2 = sahteKs({ 'L-2': { ulusal: 80 }, 'M-1': { _: 40 }, 'I-1': { _: 10 } });
const K3 = { roller: { yurutucu: 90, arastirmaci: 45, danisman: 30, bursiyer: 15 }, bursiyerMinAy: 6 };

describe('Rol, durum, ekip ve seçenek yöntemleri', () => {
  const rolFaaliyeti = (/** @type {any} */ veri) => Faaliyet.olustur({ id: '1', kod: 'K-3', ...veri });

  test('K-3 araştırmacı → 45', () => {
    const f = rolFaaliyeti({ ozellikler: { rol: 'arastirmaci' } });
    expect(new RolePuanlama(K3).hesapla(f, ks2)).toBe(45);
  });

  test('K-3 bursiyer 5 ay → 0, 6 ay → 15', () => {
    const y = new RolePuanlama(K3);
    expect(y.hesapla(rolFaaliyeti({ miktar: 5, ozellikler: { rol: 'bursiyer' } }), ks2)).toBe(0);
    expect(y.hesapla(rolFaaliyeti({ miktar: 6, ozellikler: { rol: 'bursiyer' } }), ks2)).toBe(15);
  });

  test('bursiyerMinAy parametresi varsayılanı değiştirir', () => {
    const y = new RolePuanlama({ ...K3, bursiyerMinAy: 3 });
    expect(y.hesapla(rolFaaliyeti({ miktar: 3, ozellikler: { rol: 'bursiyer' } }), ks2)).toBe(15);
  });

  test('K-3 tanımsız rol → FaaliyetHatasi', () => {
    const f = rolFaaliyeti({ ozellikler: { rol: 'gozlemci' } });
    expect(() => new RolePuanlama(K3).hesapla(f, ks2)).toThrow(FaaliyetHatasi);
  });

  test('RolePuanlama roller olmadan oluşturulamaz', () => {
    expect(() => new RolePuanlama({})).toThrow(Error);
    expect(() => new RolePuanlama({})).not.toThrow(FaaliyetHatasi);
  });

  test('L-2 ulusal patent, yalnız başvuru → 80 × ¼ = 20', () => {
    const f = Faaliyet.olustur({ id: '2', kod: 'L-2', secenek: 'ulusal', ozellikler: { durum: 'basvuru' } });
    expect(new DurumCarpanliPuanlama().hesapla(f, ks2)).toBe(20);
  });

  test('L tescil × 1, ticari × 2', () => {
    const y = new DurumCarpanliPuanlama();
    const tescil = Faaliyet.olustur({ id: '2', kod: 'L-2', secenek: 'ulusal', ozellikler: { durum: 'tescil' } });
    const ticari = Faaliyet.olustur({ id: '3', kod: 'L-2', secenek: 'ulusal', ozellikler: { durum: 'ticari' } });
    expect(y.hesapla(tescil, ks2)).toBe(80);
    expect(y.hesapla(ticari, ks2)).toBe(160);
  });

  test('L tanımsız durum → FaaliyetHatasi', () => {
    const f = Faaliyet.olustur({ id: '2', kod: 'L-2', secenek: 'ulusal', ozellikler: { durum: 'iptal' } });
    expect(() => new DurumCarpanliPuanlama().hesapla(f, ks2)).toThrow(FaaliyetHatasi);
  });

  test('EkipPuanlama ekipte yarıya iner', () => {
    const y = new EkipPuanlama();
    const ekip = Faaliyet.olustur({ id: '4', kod: 'M-1', ozellikler: { ekip: true } });
    const bireysel = Faaliyet.olustur({ id: '5', kod: 'M-1' });
    expect(y.hesapla(ekip, ks2)).toBe(20);
    expect(y.hesapla(bireysel, ks2)).toBe(40);
  });

  test('SecenekliPuanlama ikinci danışman × 0,5', () => {
    const y = new SecenekliPuanlama();
    const ikinci = Faaliyet.olustur({ id: '6', kod: 'I-1', ozellikler: { ikinciDanisman: true } });
    const tek = Faaliyet.olustur({ id: '7', kod: 'I-1' });
    expect(y.hesapla(ikinci, ks2)).toBe(5);
    expect(y.hesapla(tek, ks2)).toBe(10);
  });

  test('yontemOlustur doğru alt sınıfı döndürür ve bilinmeyende hata fırlatır', () => {
    expect(yontemOlustur('ROL', K3)).toBeInstanceOf(RolePuanlama);
    expect(() => yontemOlustur('XYZ', {})).toThrow('Bilinmeyen puanlama yöntemi: XYZ');
  });

  test('yontemOlustur yedi anahtarın tamamını tanır', () => {
    const beklenen = {
      YAZAR_CARPANLI: YazarCarpanliPuanlama,
      YAZAR_BOLUMLU: YazarSayisinaBolunenPuanlama,
      MIKTARLI: MiktarliPuanlama,
      ROL: RolePuanlama,
      DURUM_CARPANLI: DurumCarpanliPuanlama,
      EKIP: EkipPuanlama,
      SECENEKLI: SecenekliPuanlama,
    };
    for (const [tip, sinif] of Object.entries(beklenen)) {
      expect(yontemOlustur(tip, K3)).toBeInstanceOf(sinif);
    }
  });
});
