// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Örnek: Mühendislik temel alanında doçentlik başvurusu (Madde 7 ve 11).
// Çalıştır: npm run ornek
//
// Ek-1 çarpanları yönetmeliğin Tablo 3'üdür; faaliyet puanları örnek değerdir.
// Koşul kayıtları tasarım belgesi 3.7'deki tablonun karşılığıdır.

import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';

const MESAJ = 'Bu koşul için gerekli puan {gerekli}, mevcut puanınız {mevcut}.';

const tur = (kod, ad, puanlamaYontemi, secenekler, yontemParametreleri = {}) => ({
  kod, ad, kategori: kod.split('-')[0], puanlamaYontemi, yontemParametreleri,
  secenekler: Object.entries(secenekler).map(([secenekKodu, puan]) => ({ secenekKodu, etiket: secenekKodu, puan })),
});

const kosul = (id, maddeNo, sira, tip, aciklama, parametreler, ek = {}) => ({
  id, kadro: 'DOCENT', temelAlan: 'MUH', ustKosulId: null, maddeNo, sira, tip, aciklama,
  parametreler, tuketir: false, referansToplam: false, mesajSablonu: MESAJ, ...ek,
});

const A_MAKALE = ['A-1a', 'A-1b', 'A-2a', 'A-2b'];

const kuralSetiJson = {
  id: 1, ad: 'KTÜN Ölçütleri 2027 (örnek)', versiyon: 'v1', yururlukTarihi: '2027-04-01',
  faaliyetTurleri: [
    tur('A-1a', 'Q1 / %10 dergide makale', 'YAZAR_CARPANLI', { Q1: 90, yuzde10: 60 }),
    tur('A-1b', 'Q2 / AHCI dergide makale', 'YAZAR_CARPANLI', { Q2: 70 }),
    tur('A-3a', 'ESCI / Scopus dergide makale', 'YAZAR_CARPANLI', { standart: 30 }),
    tur('B-1', 'Uluslararası tam metin bildiri', 'YAZAR_CARPANLI', { standart: 20 }),
    tur('C-1', 'Uluslararası kitap', 'YAZAR_BOLUMLU', { standart: 60 }),
    tur('D-1', 'Ulusal hakemli makale', 'YAZAR_CARPANLI', { standart: 25 }),
    tur('E-3', 'Ulusal poster (tam metin)', 'YAZAR_CARPANLI', { tamMetin: 6 }),
    tur('G-1', 'SCI atıf', 'MIKTARLI', { standart: 3 }),
    tur('H-1', 'Lisans / lisansüstü ders', 'MIKTARLI', { standart: 1 }, { birim: 'yariyil' }),
    tur('K-3', 'TÜBİTAK projesi', 'ROL', {}, { roller: { yurutucu: 90, arastirmaci: 45, danisman: 30, bursiyer: 15 }, bursiyerMinAy: 6 }),
    tur('L-2', 'Ulusal patent', 'DURUM_CARPANLI', { ulusal: 80 }),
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
  tavanlar: [
    { tip: 'ORANSAL', kapsam: { kategoriler: ['G'] }, parametreler: { oran: 0.2 }, kadro: null, aciklama: 'Atıf (G) tavanı' },
    { tip: 'KATEGORI', kapsam: { kodlar: ['H-1'] }, parametreler: { ustSinir: 20, pencereYil: 2 }, kadro: null, aciklama: 'Ders (H-1) tavanı' },
  ],
  kosullar: [
    kosul(1, '7', 0, 'BIRINDEN_BIRI', 'Faaliyet şartı (7.1 / 7.2 / 7.3’ten biri)', {}),
    { ...kosul(2, '7.1', 1, 'BEYAN', 'Sanayi işbirliği yayını', { beyanKodu: 'SANAYI_ISBIRLIGI', beklenen: { esit: true } }), ustKosulId: 1 },
    { ...kosul(3, '7.2', 2, 'BEYAN', 'En az 6 ay post-doktora', { beyanKodu: 'POSTDOK_AY', beklenen: { min: 6 } }), ustKosulId: 1 },
    { ...kosul(4, '7.3', 3, 'MIN_ADET', 'TÜBİTAK/AB/BAP projesi', { kodlar: ['K-3'], adet: 1 }), ustKosulId: 1 },
    kosul(5, '11a', 1, 'BASLICA_ESER', 'Doktora sonrası, tezden üretilmemiş 2 başlıca eser',
      { adet: 2, tarihSiniri: 'doktora', kendiTezindenHaric: true }, { tuketir: true }),
    kosul(6, '11b', 2, 'MIN_ADET', 'A-1a/1b/2a/2b, C-1, C-2’den en az 1 faaliyet',
      { kodlar: [...A_MAKALE, 'C-1', 'C-2'], adet: 1, tarihSiniri: 'doktora', kendiTezindenHaric: true }, { tuketir: true }),
    kosul(7, '11c', 3, 'MIN_PUAN', 'A-1a … A-3a, C-1, C-2 türünden en az 100 puan',
      { kodlar: [...A_MAKALE, 'A-3a', 'C-1', 'C-2'], tarihSiniri: 'doktora', esik: 100 }, { tuketir: true }),
    kosul(8, '11d', 4, 'IKAMELI_PUAN', 'B–F kategorilerinden 70 puan (35’i doktora sonrası)',
      { kategoriler: ['B', 'C', 'D', 'E', 'F'], esik: 70, altEsik: { esik: 35, tarihSiniri: 'doktora' }, ikame: { kategoriler: ['A'] } }, { tuketir: true }),
    kosul(9, '11e', 5, 'IKAMELI_PUAN', 'K, L, M faaliyetlerinden 30 puan (doktora sonrası)',
      { kategoriler: ['K', 'L', 'M'], tarihSiniri: 'doktora', esik: 30, ikame: { kodlar: A_MAKALE } }, { tuketir: true }),
    kosul(10, '11f', 6, 'BEYAN', 'Ders veriyor ya da tez yönetiyor olmak', { beyanKodu: 'DERS_VEYA_TEZ', beklenen: { esit: true } }),
    kosul(11, '11g', 7, 'MIN_PUAN', '(A–G) + (K+L+M) faaliyetlerinden en az 400 puan',
      { kategoriler: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'M'], esik: 400 }),
    kosul(12, '11h', 8, 'MIN_PUAN', 'Tüm faaliyetlerden toplam en az 650 puan', { esik: 650 }, { referansToplam: true }),
    kosul(13, '11i', 9, 'BEYAN', 'Yabancı dil en az 65', {
      beyanKodu: 'DIL_PUANI', beklenen: { min: 65, alternatif: { beyanKodu: 'YABANCI_DIL_BOLUM', esit: true, min: 85 } },
    }),
  ],
  baslicaEserKurallari: [
    { temelAlan: 'MUH', kadroGrubu: 'DOC_PROF', secenekNo: 1, faaliyetKodlari: A_MAKALE, gerekliAdet: null,
      sartlar: { herhangiBiri: ['tekYazar', 'danismaniIle', 'kProjesinden'] }, aciklama: 'A-1/A-2 makale' },
    { temelAlan: 'MUH', kadroGrubu: 'DOC_PROF', secenekNo: 2, faaliyetKodlari: ['A-3a'], gerekliAdet: 3,
      sartlar: {}, aciklama: '3 adet A-3a makale' },
  ],
};

const aday = {
  kadro: 'DOCENT', temelAlan: 'MUH',
  doktoraTarihi: '2018-06-01', docentlikTarihi: null, basvuruTarihi: '2027-04-15',
  beyanlar: { POSTDOK_AY: 0, DERS_VEYA_TEZ: true, DIL_PUANI: 72 },
};

const faaliyetler = [
  { id: 'm1', kod: 'A-1a', secenek: 'Q1', tarih: '2021-03-10', yazarSayisi: 1, baslicaEser: true },
  { id: 'm2', kod: 'A-1b', secenek: 'Q2', tarih: '2024-03-14', yazarSayisi: 4, yazarSirasi: 2, baslicaEser: true, ozellikler: { danismaniIle: true } },
  { id: 'm3', kod: 'A-1b', secenek: 'Q2', tarih: '2022-09-01', yazarSayisi: 3, yazarSirasi: 2, baslicaEser: true },
  { id: 'm4', kod: 'A-3a', secenek: 'standart', tarih: '2017-05-20', yazarSayisi: 2, yazarSirasi: 1 },
  { id: 'm5', kod: 'A-3a', secenek: 'standart', tarih: '2023-01-15', yazarSayisi: 3, yazarSirasi: 3 },
  { id: 'b1', kod: 'B-1', tarih: '2019-10-01', yazarSayisi: 2, yazarSirasi: 1 },
  { id: 'b2', kod: 'B-1', tarih: '2022-06-12', yazarSayisi: 3, yazarSirasi: 2 },
  { id: 'd1', kod: 'D-1', tarih: '2020-11-05', yazarSayisi: 2, yazarSirasi: 2 },
  { id: 'e1', kod: 'E-3', secenek: 'tamMetin', tarih: '2023-05-01', yazarSayisi: 4, yazarSirasi: 2 },
  { id: 'g1', kod: 'G-1', miktar: 60 },
  { id: 'h1', kod: 'H-1', tarih: '2026-02-01', miktar: 26 },
  { id: 'k1', kod: 'K-3', tarih: '2023-01-01', ozellikler: { rol: 'arastirmaci' } },
  { id: 'l1', kod: 'L-2', secenek: 'ulusal', tarih: '2025-08-01', ozellikler: { durum: 'basvuru' } },
  { id: 'z1', kod: 'Z-9', tarih: '2024-01-01' },
];

// ---------------------------------------------------------------- çıktı
const sayi = x => (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(/0$/, '').replace('.', ','));
const satir = (...p) => console.log(...p);

const ks = KuralSeti.jsondanOlustur(kuralSetiJson);
const rapor = new HesaplamaMotoru(ks).calistir(faaliyetler, aday).toJSON();

const sagl = rapor.kosulSonuclari.filter(k => k.saglandi).length;
satir(`\nSONUÇ RAPORU · Doçentlik · Mühendislik · ${kuralSetiJson.ad} ${rapor.kuralSeti.versiyon}`);
satir('─'.repeat(78));
satir(rapor.tumuSaglandi ? 'TÜM KOŞULLAR SAĞLANDI' : 'EKSİK KOŞUL VAR',
  `  ${sagl} / ${rapor.kosulSonuclari.length} koşul sağlandı · Genel toplam ${sayi(rapor.genelToplam)}`);

satir('\nFaaliyetler (ham → tavan sonrası puan)');
for (const f of rapor.faaliyetler) {
  satir(`  ${f.kod.padEnd(5)} ${f.id.padEnd(3)} ${sayi(f.hamPuan).padStart(7)} → ${sayi(f.puan).padStart(7)}`
    + (f.notlar.length ? `   (${f.notlar.join('; ')})` : ''));
}
satir('  Kategori toplamları:', Object.entries(rapor.kategoriToplamlari).map(([k, v]) => `${k}=${sayi(v)}`).join('  '));

satir('\nKoşullar');
for (const k of rapor.kosulSonuclari) {
  satir(`  ${k.saglandi ? '✓' : '✗'} ${k.maddeNo.padEnd(4)} ${k.aciklama}`);
  satir(`         ${sayi(k.mevcut)} / ${sayi(k.gerekli)}` + (k.kullanilanlar.length ? `   sayılan: ${k.kullanilanlar.join(', ')}` : ''));
  if (k.detay?.ikame) satir(`         ana ${sayi(k.detay.ana)} + ikame ${sayi(k.detay.ikame)}`);
  for (const a of k.altSonuclar) satir(`         ${a.saglandi ? '✓' : '✗'} ${a.maddeNo} ${a.aciklama}`);
  for (const u of k.detay?.uymayanlar ?? []) satir(`         ★ ${u.id} başlıca eser sayılmadı: ${u.nedenler.join(', ')}`);
  if (!k.saglandi && k.mesaj) satir(`         ${k.mesaj} Eksik: ${sayi(k.eksik)}`);
}

if (rapor.uyarilar.length) {
  satir('\nUyarılar');
  for (const u of rapor.uyarilar) satir(`  ! ${u.faaliyetId}: ${u.mesaj}`);
}
satir('\nYalnızca girilen değerlere göre hesaplandı, resmî değerlendirmenin yerini tutmaz.\n');
