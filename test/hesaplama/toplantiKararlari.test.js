// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Aralık 2026 toplantısında netleşen yorumlar, gerçek kural seti verisiyle.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';

const kuralSeti = KuralSeti.jsondanOlustur(
  JSON.parse(readFileSync(new URL('../frontend/yardimcilar/kuralSeti.json', import.meta.url), 'utf8')),
);
const ADAY = { doktoraTarihi: '2015-06-01', docentlikTarihi: '2020-06-01', basvuruTarihi: '2027-05-01' };
let sayac = 0;
const f = (kod, ek = {}) => ({ id: `t${++sayac}`, kod, baslik: `Eser ${sayac}`, tarih: '2022-01-01', ...ek });
const calistir = (kadro, temelAlan, faaliyetler, ek = {}) =>
  new HesaplamaMotoru(kuralSeti).calistir(faaliyetler, { ...ADAY, kadro, temelAlan, ...ek }).toJSON();
const kosul = (rapor, maddeNo) => rapor.kosulSonuclari.find((k) => k.maddeNo === maddeNo);
const puan = (rapor, faaliyet) => rapor.faaliyetler.find((x) => x.id === faaliyet.id).puan;

test('R-2: TÜBİTAK / TÜBA / YÖK ödülü 150, eşdeğer kurum ödülü 75 puandır', () => {
  const r = calistir('DOCENT', 'MUH', [f('R-2', { secenek: 'birinci' }), f('R-2', { secenek: 'ikinci' })]);
  expect(r.faaliyetler.map((x) => x.puan)).toEqual([150, 75]);
});

describe('Madde 12d: B–F puanı ve A kategorisinden ekleme', () => {
  // C-1 30 puan (ECM), C-2 BKCI 30 puan; A-4a hiçbir önceki koşulda tüketilmez.
  const kitap = (tarih) => f('C-1', { secenek: 'ecmPqecJstorDoab', tarih });
  const makaleler = () => Array.from({ length: 12 }, () => f('A-4a'));
  const k12d = (faaliyetler) => kosul(calistir('DOCENT', 'MIM_SOS_SAG', faaliyetler), '12d');

  test('puan varsa ve doktora sonrası 35 sınırı sağlanıyorsa eksik kısım A ile tamamlanır', () => {
    const k = k12d([kitap('2022-01-01'), f('C-2', { secenek: 'ecmPqecJstorDoab' }), ...makaleler()]);
    expect(k.detay.ana).toBe(45);
    expect(k).toMatchObject({ saglandi: true, mevcut: 70 });
    expect(k.detay.ikameEngeli).toBeUndefined();
  });

  test('puan var ama doktora sonrası 35 sınırının altındaysa A’dan ekleme yapılmaz', () => {
    const k = k12d([kitap('2022-01-01'), ...makaleler()]);
    expect(k).toMatchObject({ saglandi: false, mevcut: 30 });
    expect(k.detay).toMatchObject({ ikame: 0, ikameEngeli: { gerekli: 35, mevcut: 30 } });
  });

  test('hiç puan yoksa koşulun tamamı A ile sağlanabilir', () => {
    expect(k12d(makaleler())).toMatchObject({ saglandi: true, mevcut: 70, detay: { ana: 0, ikame: 70 } });
  });

  test('Madde 11d değişmez: sınırın altındaki puan da A ile tamamlanır', () => {
    const r = calistir('DOCENT', 'MUH', [f('D-2'), ...makaleler()]);
    expect(kosul(r, '11d')).toMatchObject({ saglandi: true, mevcut: 70 });
  });
});

test('hakemlik: bir takvim yılında en çok 10 faaliyet puanlanır (O-7.3 dahil)', () => {
  const yil = (tarih) => [f('O-7.1', { miktar: 8, tarih }), f('O-7.3', { secenek: 'disDanismanlik', miktar: 4, tarih })];
  const r = calistir('DOCENT', 'MUH', [...yil('2022-03-01'), ...yil('2023-03-01')]);
  // Her yıl 8 × 2 + (4 yerine 2) × 3.
  expect(r.faaliyetler.map((x) => x.puan)).toEqual([16, 6, 16, 6]);
});

describe('Madde 8: yeniden atamada H-1 ve G en fazla 5 puan, yıl fark etmez', () => {
  const yeniden = (faaliyetler) =>
    calistir('DR_OGR_YENIDEN', 'MUH', faaliyetler, { sonAtamaTarihi: '2021-01-01', beyanlar: { ATAMA_YIL: 6 } });

  test('son 2 yıldan eski ama son atamadan sonraki dersler sayılır, toplam 5 ile sınırlanır', () => {
    const dersler = [f('H-1', { miktar: 3, tarih: '2021-10-01' }), f('H-1', { miktar: 4, tarih: '2026-10-01' })];
    const r = yeniden(dersler);
    expect(dersler.map((d) => puan(r, d))).toEqual([3, 2]);
    expect(kosul(r, '8').mevcut).toBe(5);
  });

  test('sınırı son atamadan önceki faaliyetler doldurmaz', () => {
    const eski = [f('H-1', { miktar: 5, tarih: '2019-10-01' }), f('G-1', { miktar: 5, tarih: '2019-10-01' })];
    const yeni = [f('H-1', { miktar: 5, tarih: '2022-10-01' }), f('G-1', { miktar: 5, tarih: '2022-10-01' })];
    const r = yeniden([...eski, ...yeni]);
    expect(yeni.map((x) => puan(r, x))).toEqual([5, 5]);
    expect(eski.map((x) => puan(r, x))).toEqual([0, 0]);
    expect(kosul(r, '8').mevcut).toBe(10);
  });

  test('diğer kadrolarda H-1 son 2 yıl penceresi ve 20 puan sınırı sürer', () => {
    const dersler = [f('H-1', { miktar: 6, tarih: '2021-10-01' }), f('H-1', { miktar: 25, tarih: '2026-10-01' })];
    const r = calistir('DOCENT', 'MUH', dersler);
    expect(dersler.map((d) => puan(r, d))).toEqual([0, 20]);
  });
});

describe('aynı toplantıda en çok 2 bildiri', () => {
  const bildiri = (kod, toplanti = 'Konya Sempozyumu') => f(kod, { secenek: 'tamMetin', ozellikler: { toplanti } });

  test('sınır bildirinin türüne bakılmaksızın uygulanır; fazlası 0 puandır ve adet koşulunda sayılmaz', () => {
    const r = calistir('DR_OGR_UYESI', 'MIM_SOS_SAG', [bildiri('B-1'), bildiri('B-1'), bildiri('E-1'), f('D-1')]);
    expect(r.faaliyetler.map((x) => x.puan > 0)).toEqual([true, true, false, true]);
    expect(r.faaliyetler[2].notlar[0]).toMatch(/en fazla 2 adedi değerlendirilir.* → 0$/);
    // 10c: B-1, B-3, D-1 ya da E-1 türü en az dört faaliyet.
    expect(kosul(r, '10c')).toMatchObject({ mevcut: 3, saglandi: false });
  });

  test('farklı toplantılardaki bildiriler birbirini sınırlamaz', () => {
    const r = calistir('DR_OGR_UYESI', 'MIM_SOS_SAG', [bildiri('B-1'), bildiri('B-1'), bildiri('E-1', 'Ankara Kongresi'), f('D-1')]);
    expect(kosul(r, '10c')).toMatchObject({ mevcut: 4, saglandi: true });
  });
});

test('doktora tarihiyle aynı gün yayımlanan eser doktora sonrası sayılır (11b)', () => {
  const k = (tarih) => kosul(calistir('DOCENT', 'MUH', [f('A-1b', { tarih })]), '11b').saglandi;
  expect([k('2015-05-31'), k('2015-06-01')]).toEqual([false, true]);
});

test('13a: doçentlik tarihiyle aynı gün yayımlanan başlıca eser "doçentlik sonrası" sayılır', () => {
  const eser = (tarih) => f('A-1b', { tarih, baslicaEser: true });
  const k = (tarih) => kosul(calistir('PROFESOR', 'MUH', [eser('2018-01-01'), eser('2018-02-01'), eser(tarih)]), '13a').saglandi;
  expect([k('2020-05-31'), k('2020-06-01')]).toEqual([false, true]);
});

test('13c ve 14c: ikame yayın doktora sonrası olmalıdır, doçentlik sonrası olması gerekmez', () => {
  for (const [alan, madde] of [['MUH', '13c'], ['MIM_SOS_SAG', '14c']]) {
    const mevcut = (tarih) => kosul(calistir('PROFESOR', alan, [f('A-1a', { secenek: 'Q1', tarih })]), madde).mevcut;
    expect([mevcut('2014-01-01'), mevcut('2018-01-01')], madde).toEqual([0, 50]);
  }
  // Ana puan (K, L, M) için doçentlik sonrası şartı sürer.
  const patent = f('L-1', { secenek: 'patent', tarih: '2018-01-01', ozellikler: { durum: 'tescil' } });
  expect(kosul(calistir('PROFESOR', 'MUH', [patent]), '13c').mevcut).toBe(0);
});

describe('adet koşulunda (11b) kullanılacak eseri aday seçer', () => {
  const eserler = (isaretli) => [
    f('A-1a', { secenek: 'Q1' }), f('A-1b'), f('A-2b', { ozellikler: isaretli ? { adetteKullan: true } : {} }),
  ];

  test('işaretlenen eser 11b’de kullanılır, yüksek puanlılar 11c’ye kalır', () => {
    const liste = eserler(true);
    const r = calistir('DOCENT', 'MUH', liste);
    expect(kosul(r, '11b').kullanilanlar).toEqual([liste[2].id]);
    expect(kosul(r, '11c')).toMatchObject({ mevcut: 100, saglandi: true });
  });

  test('işaret yoksa en yüksek puanlı eser kullanılır', () => {
    const liste = eserler(false);
    const r = calistir('DOCENT', 'MUH', liste);
    expect(kosul(r, '11b').kullanilanlar).toEqual([liste[0].id]);
    expect(kosul(r, '11c').saglandi).toBe(false);
  });
});
