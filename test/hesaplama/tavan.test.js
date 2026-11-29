// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, test } from 'vitest';
import { Aday } from '../../frontend/js/hesaplama/modeller/Aday.js';
import { Faaliyet } from '../../frontend/js/hesaplama/modeller/Faaliyet.js';
import { Filtre } from '../../frontend/js/hesaplama/modeller/Filtre.js';
import { PuanliFaaliyet } from '../../frontend/js/hesaplama/modeller/PuanliFaaliyet.js';
import { KategoriTavani } from '../../frontend/js/hesaplama/tavan/KategoriTavani.js';
import { OransalTavan } from '../../frontend/js/hesaplama/tavan/OransalTavan.js';
import { DonemselAdetTavani } from '../../frontend/js/hesaplama/tavan/DonemselAdetTavani.js';
import { ToplamAdetTavani } from '../../frontend/js/hesaplama/tavan/ToplamAdetTavani.js';
import { GrupAdetTavani } from '../../frontend/js/hesaplama/tavan/GrupAdetTavani.js';
import { Tavan } from '../../frontend/js/hesaplama/tavan/Tavan.js';
import { tavanOlustur } from '../../frontend/js/hesaplama/fabrikalar/tavanFabrikasi.js';

const aday = Aday.olustur({
  kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2018-06-01', docentlikTarihi: null,
});
const referansTarihi = new Date('2027-04-01');
let sayac = 0;
function pf(kod, puan, ek = {}) {
  return new PuanliFaaliyet(Faaliyet.olustur({ id: `f${++sayac}`, kod, ...ek }), puan);
}

describe('Tavan', () => {
  test('soyut sınıf doğrudan oluşturulamaz', () => {
    expect(() => new Tavan({ kapsam: new Filtre() })).toThrow(TypeError);
  });

  test('uygula yazılmamışsa hata fırlatır', () => {
    class Eksik extends Tavan {}
    expect(() => new Eksik({ kapsam: new Filtre() }).uygula([], {})).toThrow('Eksik.uygula() yazılmalı');
  });

  test('kirp toplamı yuvarlayarak biriktirir', () => {
    const liste = [pf('H-1', 0.1), pf('H-1', 0.2), pf('H-1', 0.1)];
    new KategoriTavani({ kapsam: new Filtre({ kategoriler: ['H'] }), ustSinir: 0.4 })
      .uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste.map((p) => p.puan)).toEqual([0.1, 0.2, 0.1]);
    expect(liste[2].notlar).toEqual([]);
  });

  test('kirp birden çok faaliyette sırayla keser', () => {
    const liste = [pf('X-1', 10), pf('X-1', 10), pf('X-1', 10)];
    const t = new KategoriTavani({ kapsam: new Filtre(), ustSinir: 25, aciklama: 'Sınır' });
    t.uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste.map((p) => p.puan)).toEqual([10, 10, 5]);
    expect(liste[0].notlar).toEqual([]);
    expect(liste[2].notlar).toEqual(['Sınır: 10 → 5']);
  });

  test('sınırı aşan sonrası 0 olur', () => {
    const liste = [pf('X-1', 30), pf('X-1', 10)];
    new KategoriTavani({ kapsam: new Filtre(), ustSinir: 25 })
      .uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste.map((p) => p.puan)).toEqual([25, 0]);
  });

  test('kapsam dışı faaliyetlere dokunmaz', () => {
    const liste = [pf('G-1', 100), pf('A-1a', 100)];
    new KategoriTavani({ kapsam: new Filtre({ kategoriler: ['G'] }), ustSinir: 10 })
      .uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste.map((p) => p.puan)).toEqual([10, 100]);
  });
});

describe('OransalTavan', () => {
  test('G-1 atıf × 60, doçentlik: 180 → tavan 650 × %20 = 130', () => {
    const liste = [pf('G-1', 180, { miktar: 60 })];
    new OransalTavan({ kapsam: new Filtre({ kategoriler: ['G'] }), oran: 0.2, aciklama: 'Atıf tavanı' })
      .uygula(liste, { aday, toplamEsik: 650, referansTarihi });
    expect(liste[0].puan).toBe(130);
    expect(liste[0].notlar).toEqual(['Atıf tavanı: 180 → 130']);
  });

  test('toplamEsik yoksa dokunmaz', () => {
    const liste = [pf('G-1', 180)];
    new OransalTavan({ kapsam: new Filtre({ kategoriler: ['G'] }) })
      .uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste[0].puan).toBe(180);
    expect(liste[0].notlar).toEqual([]);
  });
});

describe('KategoriTavani pencere', () => {
  const kapsam = new Filtre({ kategoriler: ['H'] });
  const tavan = () => new KategoriTavani({ kapsam, ustSinir: 20, pencereYil: 2, aciklama: 'Ders tavanı' });

  test('H-1 son 2 yılda 26 ders-yarıyıl → 20', () => {
    const liste = [pf('H-1', 26, { tarih: '2026-04-01' })];
    tavan().uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste[0].puan).toBe(20);
    expect(liste[0].notlar).toEqual(['Ders tavanı: 26 → 20']);
  });

  test('H-1 pencere dışındaki faaliyet 0 olur', () => {
    const liste = [pf('H-1', 10, { tarih: '2024-03-01' })];
    tavan().uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste[0].puan).toBe(0);
    expect(liste[0].notlar.join()).toContain('son 2 yıl dışında');
  });

  test('tarihsiz faaliyet 0 olur, pencere içi olanlar sınırı birlikte paylaşır', () => {
    const liste = [
      pf('H-1', 12, { tarih: '2026-10-01' }),
      pf('H-1', 5),
      pf('H-1', 12, { tarih: '2027-01-01' }),
    ];
    tavan().uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste.map((p) => p.puan)).toEqual([12, 0, 8]);
    expect(liste[1].notlar).toEqual(['Ders tavanı: son 2 yıl dışında']);
  });

  test('varsayılan başvuru tarihiyle tam pencere sınırındaki faaliyet içeride kalır', () => {
    const varsayilan = Aday.olustur({ kadro: 'DOCENT', temelAlan: 'MUH' });
    const sinir = new Date(varsayilan.basvuruTarihi);
    sinir.setUTCFullYear(sinir.getUTCFullYear() - 2);
    const liste = [pf('H-1', 5, { tarih: sinir.toISOString().slice(0, 10) })];
    tavan().uygula(liste, { aday: varsayilan, toplamEsik: null, referansTarihi: varsayilan.basvuruTarihi });
    expect(liste[0].puan).toBe(5);
  });

  test('tam kesim tarihi pencere içindedir', () => {
    const liste = [pf('H-1', 5, { tarih: '2025-04-01' })];
    tavan().uygula(liste, { aday, toplamEsik: null, referansTarihi });
    expect(liste[0].puan).toBe(5);
  });
});

describe('tavanOlustur', () => {
  test('KATEGORI ve ORANSAL kayıtlarından tavan kurar', () => {
    const k = tavanOlustur({
      tip: 'KATEGORI', kapsam: { kategoriler: ['H'] },
      parametreler: { ustSinir: 20, pencereYil: 2 }, kadro: null, aciklama: 'Ders',
    });
    expect(k).toBeInstanceOf(KategoriTavani);
    expect(k.ustSinir).toBe(20);
    expect(k.pencereYil).toBe(2);
    expect(k.kapsam).toBeInstanceOf(Filtre);
    const o = tavanOlustur({ tip: 'ORANSAL', parametreler: { oran: 0.3 } });
    expect(o).toBeInstanceOf(OransalTavan);
    expect(o.oran).toBe(0.3);
    expect(o.aciklama).toBe('');
    expect(o.kadro).toBeNull();
  });

  test('bilinmeyen tip hata verir', () => {
    expect(() => tavanOlustur({ tip: 'YOK' })).toThrow('Bilinmeyen tavan tipi: YOK');
  });
});

describe('Adet tavanları', () => {
  const baglam = { aday, toplamEsik: null, referansTarihi };
  const kapsam = new Filtre();

  test('N: yılda en fazla 4 — 2025 içinde 3 + 3 adet → ikinci girişin 1/3 puanı kalır', () => {
    const liste = [
      pf('N-1', 30, { miktar: 3, tarih: '2025-02-01' }),
      pf('N-1', 30, { miktar: 3, tarih: '2025-09-01' }),
    ];
    new DonemselAdetTavani({ kapsam, maxAdet: 4, aciklama: 'N yıllık' }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([30, 10]);
    expect(liste[0].notlar).toEqual([]);
    expect(liste[1].notlar).toEqual(['N yıllık: 30 → 10']);
  });

  test('Dönemsel tavan yılları ayrı sayar', () => {
    const liste = [
      pf('N-1', 40, { miktar: 4, tarih: '2024-12-31' }),
      pf('N-1', 40, { miktar: 4, tarih: '2025-01-01' }),
    ];
    new DonemselAdetTavani({ kapsam, maxAdet: 4 }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([40, 40]);
  });

  test('Dönemsel tavan tarihsizleri tek grupta toplar, miktarı 0 olan kapasite almaz', () => {
    const liste = [
      pf('N-1', 20, { miktar: 2 }),
      pf('N-1', 5, { miktar: 0 }),
      pf('N-1', 20, { miktar: 4 }),
      pf('N-1', 20, { miktar: 2, tarih: '2025-01-01' }),
    ];
    new DonemselAdetTavani({ kapsam, maxAdet: 3 }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([20, 5, 5, 20]);
  });

  test('Dönemsel tavan desteklenmeyen dönemi reddeder', () => {
    expect(() => new DonemselAdetTavani({ kapsam, maxAdet: 4, donem: 'ay' })).toThrow('Desteklenmeyen dönem: ay');
  });

  test('Bilirkişilik toplam en fazla 10', () => {
    const liste = [pf('O-9', 70, { miktar: 7 }), pf('O-9', 70, { miktar: 7 })];
    new ToplamAdetTavani({ kapsam, maxAdet: 10, aciklama: 'Bilirkişilik' }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([70, 30]);
    expect(liste[1].notlar).toEqual(['Bilirkişilik: 70 → 30']);
  });

  test('Toplam tavan doluysa sonrakini 0 yapar, kapsam dışına dokunmaz', () => {
    const liste = [pf('O-9', 10, { miktar: 10 }), pf('O-9', 10, { miktar: 1 }), pf('G-1', 10, { miktar: 5 })];
    new ToplamAdetTavani({ kapsam: new Filtre({ kategoriler: ['O'] }), maxAdet: 10 }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([10, 0, 10]);
  });

  test('B, E: aynı toplantıdan en fazla 2 bildiri, yüksek puanlılar kalır', () => {
    const t = (toplanti) => ({ ozellikler: toplanti === undefined ? {} : { toplanti } });
    const liste = [
      pf('B-1', 8, t('ICSE 2024')),
      pf('B-1', 12, t('ICSE 2024')),
      pf('B-1', 10, t('ICSE 2024')),
      pf('B-1', 9, t()),
    ];
    new GrupAdetTavani({ kapsam, aciklama: 'Toplantı' }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([0, 12, 10, 9]);
    expect(liste[0].notlar).toEqual(['Toplantı: 8 → 0']);
    expect(liste[3].notlar).toEqual([]);
  });

  test('Grup tavanı eşit puanda giriş sırasını korur ve grupAlani/maxAdet ayarlanabilir', () => {
    const o = (v) => ({ ozellikler: { yayin: v } });
    const liste = [pf('B-1', 5, o('a')), pf('B-1', 5, o('a')), pf('B-1', 5, o('b'))];
    new GrupAdetTavani({ kapsam, grupAlani: 'yayin', maxAdet: 1 }).uygula(liste, baglam);
    expect(liste.map((p) => p.puan)).toEqual([5, 0, 5]);
  });

  test('tavanOlustur beş tipi de tanır', () => {
    const tipler = {
      KATEGORI: KategoriTavani, ORANSAL: OransalTavan, DONEMSEL_ADET: DonemselAdetTavani,
      TOPLAM_ADET: ToplamAdetTavani, GRUP_ADET: GrupAdetTavani,
    };
    for (const [tip, Sinif] of Object.entries(tipler)) {
      const t = tavanOlustur({ tip, parametreler: { ustSinir: 1, maxAdet: 3 } });
      expect(t).toBeInstanceOf(Sinif);
    }
    expect(tavanOlustur({ tip: 'DONEMSEL_ADET', parametreler: { maxAdet: 4 } }).donem).toBe('yil');
    expect(tavanOlustur({ tip: 'GRUP_ADET' }).maxAdet).toBe(2);
  });
});
