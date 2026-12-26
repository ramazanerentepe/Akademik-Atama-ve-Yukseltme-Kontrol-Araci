// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Yabancı dil sınavı beyanı: sınav seçimi, 5 yıllık geçerlilik ve denk puanın formda ve sonuçta gösterimi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kosulKarti } from '../../frontend/js/bilesenler/kosulKarti.js';
import { raporHesapla } from '../../frontend/js/hesap/hesap.js';
import { KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { tarihBeyanAdimi } from '../../frontend/js/sayfalar/hesap/tarihBeyan.js';
import { alan, alanVarMi, kuralSeti, yaz } from './yardimcilar/ortam.js';

const DOCENT = { kadro: 'DOCENT', temelAlan: 'MUH' };

function adimKur(beyanlar = {}) {
  const gonder = (e) => { beyanlar[e.anahtar] = e.deger; };
  const adim = tarihBeyanAdimi({ durum: { aday: { ...DOCENT, beyanlar } }, veri: kuralSeti, gonder });
  document.body.replaceChildren(adim.kok);
  return beyanlar;
}
/** Durum kutusunun satırları: denk puan ve geçerlilik. */
const durum = () => [...document.querySelectorAll('.dil-sinavi__durum p')].filter((p) => !p.hidden).map((p) => p.textContent).join(' | ');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-05-01T09:00:00Z'), toFake: ['Date'] });
});
afterEach(() => vi.useRealTimers());

describe('dil sınavı alanı', () => {
  it('merkezi sınavlar ve eşdeğer sınavlar dile göre gruplanır; başta yalnız seçim görünür', () => {
    adimKur();
    const secici = alan('Sınav');
    expect([...secici.querySelectorAll('optgroup')].map((g) => g.label)).toEqual([
      'Merkezi sınavlar', 'İngilizce', 'Almanca', 'Fransızca', 'İtalyanca', 'İspanyolca', 'Rusça',
    ]);
    expect([...secici.querySelectorAll('optgroup')[0].children].map((o) => o.textContent)).toEqual(['YDS', 'e-YDS', 'KPDS', 'ÜDS', 'YÖKDİL']);
    expect(secici.value).toBe('');
    expect(alanVarMi('Sınav tarihi')).toBe(false);
    expect(durum()).toBe('Yabancı dil sınavı seçilmedi');
  });

  it('YDS: tarih ve puan girilince geçerlilik sonu yazılır, 5 yılı geçen sınavda uyarır', () => {
    const b = adimKur();
    yaz(alan('Sınav'), 'YDS');
    expect(alanVarMi('Belgedeki geçerlilik tarihi')).toBe(false);
    yaz(alan('YDS puanı'), '72');
    expect(durum()).toBe('YDS puanınız 72 | Sayılması için sınav tarihini girin');
    yaz(alan('Sınav tarihi'), '2025-04-06');
    expect(b).toMatchObject({ DIL_SINAVI: 'YDS', DIL_SINAV_TARIHI: '2025-04-06', DIL_PUANI: 72 });
    expect(durum()).toBe('YDS puanınız 72 puan olarak sayılıyor | 06.04.2030 tarihine kadar geçerli');
    yaz(alan('Sınav tarihi'), '2020-04-06');
    expect(durum()).toBe('YDS puanınız 72 | Geçerliliği 06.04.2025 tarihinde dolduğu için sayılmıyor');
  });

  it('TOEFL iBT puanı denklik tablosuyla çevrilir; belgedeki geçerlilik tarihi esas alınır', () => {
    adimKur();
    yaz(alan('Sınav'), 'TOEFL_IBT');
    yaz(alan('TOEFL iBT puanı'), '96');
    expect(durum()).toBe('TOEFL iBT puanınız (96) 80 puana denk | Sayılması için sınav tarihini girin');
    yaz(alan('Sınav tarihi'), '2025-04-06');
    expect(durum()).toBe('TOEFL iBT puanınız (96) 80 puan olarak sayılıyor | 06.04.2030 tarihine kadar geçerli');
    yaz(alan('TOEFL iBT puanı'), '40');
    expect(durum()).toBe('TOEFL iBT puanınızın (40) KPDS/ÜDS/YDS/e-YDS karşılığı yok | Puan sayılmıyor');
    yaz(alan('TOEFL iBT puanı'), '96');
    yaz(alan('Belgedeki geçerlilik tarihi'), '2027-04-06');
    expect(durum()).toBe('TOEFL iBT puanınız (96) 80 puana denk | Geçerliliği 06.04.2027 tarihinde dolduğu için sayılmıyor');
  });

  it('düzeyle sonuçlanan sınavda puan yerine düzey seçilir', () => {
    const b = adimKur();
    yaz(alan('Sınav'), 'DELF_DALF');
    yaz(alan('Sınav tarihi'), '2026-01-10');
    expect([...alan('DELF & DALF sonucu').options].map((o) => o.textContent)).toEqual(['Seçin', 'DALF C2 = 100 puan', 'DALF C1 = 80 puan', 'DELF B2 = 60 puan']);
    yaz(alan('DELF & DALF sonucu'), 'DALF_C1');
    expect(b.DIL_DUZEYI).toBe('DALF_C1');
    expect(durum()).toBe('DELF & DALF sonucunuz (DALF C1) 80 puan olarak sayılıyor | 10.01.2031 tarihine kadar geçerli');
  });

  it('Goethe düzeyi iç içe parantez olmadan yazılır', () => {
    adimKur({ DIL_SINAVI: 'GOETHE', DIL_SINAV_TARIHI: '2025-04-06', DIL_DUZEYI: 'C1_GUT' });
    expect(durum()).toBe('Goethe Institut (Goethe-Zertifikat) sonucunuz (C1 · Gut, 80-89) 75 puan olarak sayılıyor | 06.04.2030 tarihine kadar geçerli');
  });

  it('merkezi sınavlar arasında puan korunur; başka ölçekteki sınava geçince önceki sonuç silinir', () => {
    const b = adimKur({ DIL_SINAVI: 'YDS', DIL_SINAV_TARIHI: '2025-04-06', DIL_PUANI: 72 });
    yaz(alan('Sınav'), 'E_YDS');
    expect(alan('e-YDS puanı').value).toBe('72');
    yaz(alan('Sınav'), 'TOEFL_IBT');
    expect(alan('TOEFL iBT puanı').value).toBe('');
    expect([b.DIL_PUANI, b.DIL_SINAV_TARIHI]).toEqual([undefined, undefined]);
  });

  it('sınavı olmayan eski kayıtta puan korunur ve sınav seçilmesi istenir', () => {
    const b = adimKur({ DIL_PUANI: 72 });
    expect(durum()).toMatch(/Kayıtlı puanın \(72\) sayılması için/);
    yaz(alan('Sınav'), 'YDS');
    expect(alan('YDS puanı').value).toBe('72');
    expect(b.DIL_PUANI).toBe(72);
  });
});

describe('sonuç kartı', () => {
  const kart = (beyanlar) => {
    const { rapor } = raporHesapla(KuralSeti.jsondanOlustur(kuralSeti), { aday: { ...DOCENT, beyanlar }, faaliyetler: [] });
    return kosulKarti({ sonuc: rapor.kosulSonuclari.find((k) => k.maddeNo === '11i'), faaliyetler: [] });
  };

  it('süresi dolan sınavın nedeni uyarı kutusunda yazar', () => {
    const k = kart({ DIL_SINAVI: 'KPDS', DIL_SINAV_TARIHI: '2012-11-18', DIL_PUANI: 90 });
    expect(k.dataset.durum).toBe('eksik');
    expect(k.querySelector('.uyari-kutusu').textContent).toContain('KPDS puanınız 90, geçerliliği 18.11.2017 tarihinde dolduğu için sayılmıyor');
  });

  it('sağlanan koşulda denk puan ayrıntılarda yazar', () => {
    const k = kart({ DIL_SINAVI: 'TOEFL_IBT', DIL_SINAV_TARIHI: '2026-04-06', DIL_PUANI: 78 });
    expect(k.dataset.durum).toBe('saglandi');
    expect(k.querySelector('.kosul-detay').textContent).toContain('TOEFL iBT puanınız (78) 65 puan olarak sayılıyor');
  });
});
