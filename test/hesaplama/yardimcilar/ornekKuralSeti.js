// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Ek-1 çarpanları yönetmeliğin Tablo 3'ünün (sayfa 17) birebir karşılığıdır;
// faaliyet puanları ise test değeridir, Tablo 1 teyidi değildir. Tavan, koşul
// ve başlıca eser kuralları boştur, ilgili testler kendi kayıtlarını ekler.

/** @returns {Object<string, any>} her çağrıda yeni bir kopya */
export function ornekKuralSetiJson() {
  return {
    id: 1,
    ad: 'Test Ölçütleri',
    versiyon: 'v1',
    yururlukTarihi: '2027-04-01',
    faaliyetTurleri: [
      {
        kod: 'E-3', ad: 'Tam metin bildiri', kategori: 'E',
        puanlamaYontemi: 'YAZAR_CARPANLI', yontemParametreleri: {},
        secenekler: [{ secenekKodu: 'tamMetin', etiket: 'Tam metin', puan: 6 }],
      },
      {
        kod: 'F-1', ad: 'Kitap', kategori: 'F',
        puanlamaYontemi: 'YAZAR_BOLUMLU', yontemParametreleri: {},
        secenekler: [{ secenekKodu: 'standart', etiket: 'Standart', puan: 20 }],
      },
      {
        kod: 'K-3', ad: 'Proje görevi', kategori: 'K',
        puanlamaYontemi: 'ROL',
        yontemParametreleri: {
          roller: { yurutucu: 90, arastirmaci: 45, danisman: 30, bursiyer: 15 },
          bursiyerMinAy: 6,
        },
        secenekler: [],
      },
      {
        kod: 'L-2', ad: 'Patent', kategori: 'L',
        puanlamaYontemi: 'DURUM_CARPANLI', yontemParametreleri: {},
        secenekler: [{ secenekKodu: 'ulusal', etiket: 'Ulusal', puan: 80 }],
      },
      {
        kod: 'G-1', ad: 'Atıf', kategori: 'G',
        puanlamaYontemi: 'MIKTARLI', yontemParametreleri: {},
        secenekler: [{ secenekKodu: 'standart', etiket: 'Standart', puan: 3 }],
      },
      {
        kod: 'H-1', ad: 'Ders', kategori: 'H',
        puanlamaYontemi: 'MIKTARLI', yontemParametreleri: { birim: 'yariyil' },
        secenekler: [{ secenekKodu: 'standart', etiket: 'Standart', puan: 1 }],
      },
      {
        kod: 'A-1a', ad: 'Makale', kategori: 'A',
        puanlamaYontemi: 'YAZAR_CARPANLI', yontemParametreleri: {},
        secenekler: [
          { secenekKodu: 'Q1', etiket: 'Q1', puan: 90 },
          { secenekKodu: 'yuzde10', etiket: 'İlk %10', puan: 60 },
        ],
      },
    ],
    yazarCarpanlari: [
      { yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null },
      { yazarSayisiMin: 2, yazarSayisiMax: 2, ilkIsim: 0.95, digerleri: 0.75 },
      { yazarSayisiMin: 3, yazarSayisiMax: 3, ilkIsim: 0.75, digerleri: 0.5 },
      { yazarSayisiMin: 4, yazarSayisiMax: 4, ilkIsim: 0.65, digerleri: 0.4 },
      { yazarSayisiMin: 5, yazarSayisiMax: 5, ilkIsim: 0.55, digerleri: 0.3 },
      { yazarSayisiMin: 6, yazarSayisiMax: 6, ilkIsim: 0.5, digerleri: 0.25 },
      { yazarSayisiMin: 7, yazarSayisiMax: 7, ilkIsim: 0.48, digerleri: 0.22 },
      { yazarSayisiMin: 8, yazarSayisiMax: 8, ilkIsim: 0.45, digerleri: 0.2 },
      { yazarSayisiMin: 9, yazarSayisiMax: 9, ilkIsim: 0.43, digerleri: 0.18 },
      { yazarSayisiMin: 10, yazarSayisiMax: 10, ilkIsim: 0.41, digerleri: 0.16 },
      { yazarSayisiMin: 11, yazarSayisiMax: 99, ilkIsim: 0.15, digerleri: 0.05 },
      { yazarSayisiMin: 100, yazarSayisiMax: null, ilkIsim: 0.1, digerleri: 0.01 },
    ],
    tavanlar: [],
    kosullar: [],
    baslicaEserKurallari: [],
  };
}
