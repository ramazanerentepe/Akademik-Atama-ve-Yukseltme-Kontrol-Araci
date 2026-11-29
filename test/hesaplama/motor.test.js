// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { kosulOlustur } from '../../frontend/js/hesaplama/fabrikalar/kosulFabrikasi.js';
import { BaslicaEserTanimi } from '../../frontend/js/hesaplama/kosul/BaslicaEserTanimi.js';
import { BirindenBiriKosulu } from '../../frontend/js/hesaplama/kosul/BirindenBiriKosulu.js';
import { ornekKuralSetiJson } from './yardimcilar/ornekKuralSeti.js';

function kuralSetiKur() {
  const json = ornekKuralSetiJson();
  json.tavanlar = [
    { tip: 'ORANSAL', kapsam: { kategoriler: ['G'] }, parametreler: { oran: 0.2 }, kadro: null, aciklama: 'G tavanı' },
  ];
  json.kosullar = [
    {
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11c', sira: 1,
      tip: 'MIN_PUAN', aciklama: 'A-1a', tuketir: true, referansToplam: false, mesajSablonu: null,
      parametreler: { kodlar: ['A-1a'], tarihSiniri: 'doktora', esik: 100 },
    },
    {
      id: 2, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11h', sira: 2,
      tip: 'MIN_PUAN', aciklama: 'Toplam', tuketir: false, referansToplam: true, mesajSablonu: null,
      parametreler: { esik: 650 },
    },
  ];
  return KuralSeti.jsondanOlustur(json);
}

const aday = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01', basvuruTarihi: '2027-05-01' };
const ks = kuralSetiKur();

describe('HesaplamaMotoru', () => {
  test('uçtan uca: puanlama → G tavanı → koşullar → rapor', () => {
    const r = new HesaplamaMotoru(ks).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' },
      { id: 'k', kod: 'K-3', ozellikler: { rol: 'arastirmaci' }, tarih: '2023-01-01' },
      { id: 'g', kod: 'G-1', miktar: 60 },
    ], aday).toJSON();
    expect(r.kategoriToplamlari).toEqual({ A: 90, G: 130, K: 45 });
    expect(r.genelToplam).toBe(265);
    expect(r.kosulSonuclari.map((k) => [k.maddeNo, k.mevcut, k.eksik])).toEqual([['11c', 90, 10], ['11h', 265, 385]]);
    expect(r.faaliyetler.find((f) => f.id === 'g').notlar).toHaveLength(1);
    expect(r.kuralSeti).toEqual({ id: 1, versiyon: 'v1' });
    expect(r.tumuSaglandi).toBe(false);
  });

  test('tanımsız kod atlanır, uyarı yazılır, kalanlar hesaplanır', () => {
    const r = new HesaplamaMotoru(ks).calistir([
      { id: 'z', kod: 'Z-9' },
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' },
    ], aday).toJSON();
    expect(r.uyarilar).toEqual([{ faaliyetId: 'z', mesaj: 'Bilinmeyen faaliyet kodu: Z-9' }]);
    expect(r.genelToplam).toBe(90);
  });

  test('geçersiz faaliyet verisi atlanır, uyarı verilir', () => {
    const r = new HesaplamaMotoru(ks).calistir([
      { kod: 'A-1a' },
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' },
    ], aday).toJSON();
    expect(r.uyarilar).toEqual([{ faaliyetId: null, mesaj: 'Faaliyet id eksik' }]);
    expect(r.genelToplam).toBe(90);
  });

  test('Madde 8 eşik çarpanı kayıt parametrelerinden okunur: atama yılı 2 × 25 = 50', () => {
    const json = ornekKuralSetiJson();
    json.kosullar = [{
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '8', sira: 1,
      tip: 'MIN_PUAN', aciklama: 'Atama yılı başına puan', tuketir: false, referansToplam: false, mesajSablonu: null,
      parametreler: { esik: 25, esikCarpaniBeyan: 'ATAMA_YIL' },
    }];
    const r = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json))
      .calistir([], { ...aday, beyanlar: { ATAMA_YIL: 2 } }).toJSON();
    expect(r.kosulSonuclari[0]).toMatchObject({ maddeNo: '8', gerekli: 50, mevcut: 0, saglandi: false });
  });

  test('kullanilanlarDahil kayıt parametrelerinden okunur: 9b, 9a’nın tükettiği eseri de sayar', () => {
    const json = ornekKuralSetiJson();
    const kayit = (id, maddeNo, parametreler) => ({
      id, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo, sira: id, tip: 'MIN_PUAN',
      aciklama: maddeNo, tuketir: true, referansToplam: false, mesajSablonu: null, parametreler,
    });
    json.kosullar = [
      kayit(1, '9a', { kodlar: ['A-1a'], esik: 50 }),
      kayit(2, '9b', { kodlar: ['A-1a'], esik: 60, kullanilanlarDahil: true }),
      kayit(3, 'x', { kodlar: ['A-1a'], esik: 1 }),
    ];
    const r = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json))
      .calistir([{ id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' }], aday).toJSON();
    expect(r.kosulSonuclari.map((s) => [s.maddeNo, s.mevcut, s.saglandi])).toEqual([
      ['9a', 90, true], ['9b', 90, true], ['x', 0, false],
    ]);
  });

  test('Ek-1 tanımsız hücresine düşen faaliyet atlanır, uyarı verilir', () => {
    const json = ornekKuralSetiJson();
    json.yazarCarpanlari.find((c) => c.yazarSayisiMin === 2).digerleri = null;
    const r = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json)).calistir([
      { id: 'e', kod: 'E-3', secenek: 'tamMetin', yazarSayisi: 2, yazarSirasi: 2 },
    ], aday).toJSON();
    expect(r.uyarilar[0].mesaj).toBe('Ek-1 çarpanı tanımsız: 2 yazar, 2. sıra');
    expect(r.uyarilar[0].faaliyetId).toBe('e');
    expect(r.faaliyetler).toEqual([]);
  });

  test('boş faaliyet listesi: her koşul mevcut 0, eksik = gerekli', () => {
    const r = new HesaplamaMotoru(ks).calistir([], aday).toJSON();
    expect(r.kosulSonuclari.map((k) => [k.maddeNo, k.mevcut, k.eksik])).toEqual([['11c', 0, 100], ['11h', 0, 650]]);
    expect(r.genelToplam).toBe(0);
    expect(r.uyarilar).toEqual([]);
    expect(r.kategoriToplamlari).toEqual({});
  });

  test('boş faaliyet listesi: MIN_ADET, IKAMELI_PUAN ve BASLICA_ESER koşulları da mevcut 0 ile değerlendirilir', () => {
    const json = ornekKuralSetiJson();
    const kayit = (id, tip, parametreler) => ({
      id, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: `m${id}`, sira: id,
      tip, aciklama: '', tuketir: true, referansToplam: false, mesajSablonu: null, parametreler,
    });
    json.kosullar = [
      kayit(1, 'MIN_ADET', { kategoriler: ['A'], adet: 2 }),
      kayit(2, 'IKAMELI_PUAN', {
        kategoriler: ['B'], esik: 70, tarihSiniri: 'doktora',
        altEsik: { esik: 35, tarihSiniri: 'doktora' }, ikame: { kategoriler: ['A'] },
      }),
      kayit(3, 'BASLICA_ESER', { adet: 1, tarihSiniri: 'doktora' }),
    ];
    json.baslicaEserKurallari = [
      { temelAlan: 'MUH', kadroGrubu: 'DOC_PROF', secenekNo: 1, faaliyetKodlari: ['A-1a'], gerekliAdet: null, sartlar: {} },
    ];
    const r = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json)).calistir([], aday);
    expect(r.kosulSonuclari.map((k) => [k.maddeNo, k.mevcut, k.saglandi])).toEqual([
      ['m1', 0, false], ['m2', 0, false], ['m3', 0, false],
    ]);
    expect(r.tumuSaglandi).toBe(false);
  });

  test('yinelenen faaliyet id ikinci kez atlanır, uyarı verilir', () => {
    const r = new HesaplamaMotoru(ks).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' },
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-06-01' },
    ], aday).toJSON();
    expect(r.uyarilar).toEqual([{ faaliyetId: 'a', mesaj: 'Yinelenen faaliyet id: a' }]);
    expect(r.faaliyetler).toHaveLength(1);
    expect(r.genelToplam).toBe(90);
  });

  test('tüm eşikler sağlanınca tumuSaglandi true olur', () => {
    const json = ornekKuralSetiJson();
    json.kosullar = [{
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11c', sira: 1,
      tip: 'MIN_PUAN', aciklama: '', tuketir: true, referansToplam: false, mesajSablonu: null,
      parametreler: { kodlar: ['A-1a'], esik: 50 },
    }];
    const r = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json)).calistir([
      { id: 'a', kod: 'A-1a', secenek: 'Q1', tarih: '2022-05-01' },
    ], aday);
    expect(r.tumuSaglandi).toBe(true);
    expect(r.toJSON().tumuSaglandi).toBe(true);
  });

  test('kadroya özgü tavan yalnızca o kadroda uygulanır', () => {
    const json = ornekKuralSetiJson();
    json.tavanlar = [
      { tip: 'KATEGORI', kapsam: { kategoriler: ['H'] }, parametreler: { ustSinir: 5 }, kadro: 'DR_OGR_YENIDEN', aciklama: 'H tavanı' },
    ];
    const motor = new HesaplamaMotoru(KuralSeti.jsondanOlustur(json));
    const veri = [{ id: 'h', kod: 'H-1', miktar: 20 }];
    expect(motor.calistir(veri, { ...aday, kadro: 'DR_OGR_YENIDEN' }).genelToplam).toBe(5);
    expect(motor.calistir(veri, aday).genelToplam).toBe(20);
  });

  test('başlıca eser koşulu kadro grubuna göre tanım bulur; tanım yoksa hata fırlatır', () => {
    const json = ornekKuralSetiJson();
    json.kosullar = [{
      id: 1, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo: '11a', sira: 1,
      tip: 'BASLICA_ESER', aciklama: '', tuketir: false, referansToplam: false, mesajSablonu: null,
      parametreler: { adet: 1 },
    }];
    expect(() => KuralSeti.jsondanOlustur(json).kosullar('DOCENT', 'MUH'))
      .toThrow('Başlıca eser tanımı bulunamadı: MUH/DOC_PROF');
    json.baslicaEserKurallari = [
      { temelAlan: 'MUH', kadroGrubu: 'DOC_PROF', secenekNo: 1, faaliyetKodlari: ['A-1a'], gerekliAdet: null, sartlar: {} },
    ];
    const [kosul] = KuralSeti.jsondanOlustur(json).kosullar('DOCENT', 'MUH');
    expect(kosul.tanim.secenekler).toEqual([{ kodlar: ['A-1a'], gerekliAdet: null, sartlar: {} }]);
  });

  test('KuralSeti.kosullar her çağrıda yeni nesne kurar ve alt kayıtları altlar olarak ekler', () => {
    const json = ornekKuralSetiJson();
    json.kosullar = [
      { id: 1, kadro: 'DOCENT', temelAlan: null, ustKosulId: null, maddeNo: '11x', sira: 1, tip: 'BIRINDEN_BIRI', parametreler: {} },
      { id: 2, kadro: 'DOCENT', temelAlan: null, ustKosulId: 1, maddeNo: '11x-1', sira: 1, tip: 'MIN_PUAN', tuketir: true, parametreler: { esik: 10 } },
      { id: 3, kadro: 'DOCENT', temelAlan: 'FEN', ustKosulId: null, maddeNo: 'baska', sira: 0, tip: 'MIN_PUAN', parametreler: { esik: 1 } },
    ];
    const k = KuralSeti.jsondanOlustur(json);
    const a = k.kosullar('DOCENT', 'MUH');
    expect(a.map((x) => x.maddeNo)).toEqual(['11x']);
    expect(a[0].altKosullar.map((x) => x.maddeNo)).toEqual(['11x-1']);
    expect(k.kosullar('DOCENT', 'MUH')[0]).not.toBe(a[0]);
  });
});

describe('HesaplamaMotoru.onizle', () => {
  test('tek faaliyetin tavansız puanını ve formül açıklamasını verir', () => {
    const r = new HesaplamaMotoru(ks).onizle({
      id: 'x', kod: 'A-1a', secenek: 'Q1', yazarSayisi: 4, yazarSirasi: 2, tarih: '2022-05-01',
    });
    expect(r).toEqual({ hamPuan: 36, aciklama: '90 × 0,40 = 36,00', hata: null });
  });

  test('G tavanı uygulanmaz: 60 atıf 180 ham puan verir', () => {
    const r = new HesaplamaMotoru(ks).onizle({ id: 'g', kod: 'G-1', miktar: 60 });
    expect(r.hamPuan).toBe(180);
    expect(r.hata).toBeNull();
  });

  test('bilinmeyen kod hata metni döner', () => {
    expect(new HesaplamaMotoru(ks).onizle({ id: 'z', kod: 'Z-9' }))
      .toEqual({ hamPuan: null, aciklama: null, hata: 'Bilinmeyen faaliyet kodu: Z-9' });
  });

  test('geçersiz faaliyet verisi hata metni döner', () => {
    expect(new HesaplamaMotoru(ks).onizle({ id: 'a', kod: 'A-1a', secenek: 'yok' }))
      .toEqual({ hamPuan: null, aciklama: null, hata: 'A-1a için tanımsız seçenek: yok' });
    expect(new HesaplamaMotoru(ks).onizle({ kod: 'A-1a' }).hata).toBe('Faaliyet id eksik');
  });
});

describe('kosulOlustur', () => {
  test('bilinmeyen tipte hata fırlatır', () => {
    expect(() => kosulOlustur({ tip: 'XYZ', maddeNo: '1' })).toThrow('Bilinmeyen koşul tipi: XYZ');
  });

  test('BIRINDEN_BIRI alt koşulu parametreler.tuketir ile bile tüketmez', () => {
    const k = kosulOlustur({
      tip: 'BIRINDEN_BIRI', maddeNo: '1', parametreler: {},
      altlar: [{ tip: 'MIN_PUAN', maddeNo: '1a', tuketir: true, parametreler: { esik: 5, tuketir: true } }],
    });
    expect(k.altKosullar[0].tuketir).toBe(false);
  });

  test('BIRINDEN_BIRI alt koşulu başlıca eser tanımını alır', () => {
    const tanim = new BaslicaEserTanimi({
      temelAlan: 'MUH', kadroGrubu: 'DOC_PROF',
      secenekler: [{ kodlar: ['A-1a'], gerekliAdet: null, sartlar: {} }],
    });
    const k = kosulOlustur({
      tip: 'BIRINDEN_BIRI', maddeNo: '1', parametreler: {},
      altlar: [{ tip: 'BASLICA_ESER', maddeNo: '1a', parametreler: { adet: 1 } }],
    }, { baslicaTanimi: tanim });
    expect(k.altKosullar[0].tanim).toBe(tanim);
    expect(() => kosulOlustur({
      tip: 'BIRINDEN_BIRI', maddeNo: '1', parametreler: {},
      altlar: [{ tip: 'BASLICA_ESER', maddeNo: '1a', parametreler: { adet: 1 } }],
    })).toThrow('Başlıca eser koşulu için tanım verilmedi: 1a');
  });

  test('IKAMELI_PUAN kaydında ikame tanımı yoksa hata fırlatır', () => {
    expect(() => kosulOlustur({
      tip: 'IKAMELI_PUAN', maddeNo: '11d', parametreler: { esik: 10, kodlar: ['A-1a'] },
    })).toThrow('İkameli koşulda ikame tanımı eksik: 11d');
  });

  test('BIRINDEN_BIRI alt koşulları tüketmez', () => {
    const k = kosulOlustur({
      tip: 'BIRINDEN_BIRI', maddeNo: '1', parametreler: {},
      altlar: [{ tip: 'MIN_PUAN', maddeNo: '1a', tuketir: true, parametreler: { esik: 5 } }],
    });
    expect(k).toBeInstanceOf(BirindenBiriKosulu);
    expect(k.altKosullar[0].tuketir).toBe(false);
  });

  test('IKAMELI_PUAN ikame filtresi ana tarih sınırını devralır', () => {
    const k = kosulOlustur({
      tip: 'IKAMELI_PUAN', maddeNo: '1',
      parametreler: { esik: 10, tarihSiniri: 'doktora', kodlar: ['A-1a'], ikame: { kodlar: ['A-2a'] } },
    });
    expect(k.ikameFiltre.tarihSiniri).toBe('doktora');
    expect([...k.ikameFiltre.kodlar]).toEqual(['A-2a']);
  });
});
