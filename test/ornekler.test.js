// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { beyanAlanlari } from '../frontend/js/hesap/beyanAlanlari.js';
import { formAlanlari } from '../frontend/js/hesap/formAlanlari.js';
import { raporHesapla } from '../frontend/js/hesap/hesap.js';
import { KuralSeti } from '../frontend/js/hesaplama/index.js';
import { jsonOku } from '../frontend/js/jsonDosya.js';
import { durumDogrula } from '../frontend/js/kayit.js';

// ornekler/ klasöründeki yükle-çalıştır hesap dosyaları: biçim, alanların kural setiyle uyumu ve README'de
// yazan beklenen sonuçlar (toplam puan, sağlanan koşul sayısı). BEKLENEN tablosu ornekler/README.md ile aynı kalmalıdır.

const kok = fileURLToPath(new NodeURL('../', import.meta.url));
const klasor = `${kok}ornekler/`;
const kuralSetiJson = JSON.parse(readFileSync(`${kok}test/frontend/yardimcilar/kuralSeti.json`, 'utf8'));
const kuralSeti = KuralSeti.jsondanOlustur(kuralSetiJson);
// Canlı kural setinin sürüm damgası (db/init/02_kural_seti.sql); örnekler bununla uyarısız yüklenir.
const GUNCEL_DAMGA = '2026-11-29T09:00:00.000Z';
const ESKI_DAMGA = '2026-10-01T09:00:00.000Z';

const BEKLENEN = {
  '01-docent-muhendislik-sartlari-sagliyor.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 847.1, saglanan: 10, kosul: 10, eksik: [], faaliyet: 27 },
  '02-docent-eksik-kosullar.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 323.1, saglanan: 4, kosul: 10, eksik: ['7', '11a', '11c', '11g', '11h', '11i'], faaliyet: 14 },
  '03-profesor-saglik.json': { kadro: 'PROFESOR', alan: 'MIM_SOS_SAG', toplam: 886.6, saglanan: 11, kosul: 11, eksik: [], faaliyet: 28 },
  '04-dr-ogretim-uyesi.json': { kadro: 'DR_OGR_UYESI', alan: 'MUH', toplam: 293.1, saglanan: 10, kosul: 11, eksik: ['9h'], faaliyet: 11 },
  '05-tavan-ornegi.json': { kadro: 'DOCENT', alan: 'MIM_SOS_SAG', toplam: 611.35, saglanan: 7, kosul: 10, eksik: ['7', '12a', '12h'], faaliyet: 23 },
  '06-eski-surum-ve-gecersiz-kod.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 49, saglanan: 3, kosul: 10, eksik: ['7', '11a', '11c', '11d', '11e', '11g', '11h'], faaliyet: 3 },
  '07-bos-hesap.json': { kadro: 'DR_OGR_UYESI', alan: 'MUH', toplam: 0, saglanan: 0, kosul: 11, eksik: ['7', '9a', '9b', '9c', '9c', '9d', '9d', '9e', '9f', '9g', '9h'], faaliyet: 0 },
  '08-dr-ogretim-uyesi-yeniden-atama.json': { kadro: 'DR_OGR_YENIDEN', alan: 'MUH', toplam: 164.25, saglanan: 1, kosul: 1, eksik: [], faaliyet: 7 },
  '09-beyan-tabanli-kurallar.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 459.5, saglanan: 8, kosul: 10, eksik: ['11c', '11h'], faaliyet: 14 },
};

const dosyalar = readdirSync(klasor).filter((ad) => ad.endsWith('.json')).sort();
const ham = (ad) => readFileSync(`${klasor}${ad}`, 'utf8');
const durumOku = (ad) => durumDogrula(JSON.parse(ham(ad)));
const hesapla = (ad) => raporHesapla(kuralSeti, durumOku(ad));

const FAALIYET_ALANLARI = ['id', 'kod', 'baslik', 'secenek', 'tarih', 'yazarSayisi', 'yazarSirasi', 'miktar', 'baslicaEser', 'ozellikler'];
/** İsteğe bağlı faaliyet alanları (yalnız girildiyse dosyada bulunur). */
const ISTEGE_BAGLI_ALANLAR = ['eserKimligi'];

describe('örnek hesap dosyaları', () => {
  it('beklenen dosyalar klasörde var, fazlası yok', () => {
    expect(dosyalar).toEqual(Object.keys(BEKLENEN).sort());
  });

  describe.each(dosyalar)('%s', (ad) => {
    const bek = BEKLENEN[ad];

    it('UTF-8, BOM yok, 2 boşluk girintili ve okunur JSON', () => {
      const tampon = readFileSync(`${klasor}${ad}`);
      expect([tampon[0], tampon[1], tampon[2]]).not.toEqual([0xef, 0xbb, 0xbf]);
      const metin = ham(ad);
      expect(metin).toBe(`${JSON.stringify(JSON.parse(metin), null, 2)}\n`);
    });

    it('JSON yükleme yolundan (jsonOku) geçer, hiçbir alan sessizce düşmez', async () => {
      const yuklenen = await jsonOku(new File([ham(ad)], ad, { type: 'application/json' }));
      const ilk = JSON.parse(ham(ad));
      expect(yuklenen).toEqual(ilk);
      expect(yuklenen.faaliyetler).toHaveLength(bek.faaliyet);
      for (const f of ilk.faaliyetler) {
        expect(Object.keys(f).filter((k) => !ISTEGE_BAGLI_ALANLAR.includes(k)).sort()).toEqual([...FAALIYET_ALANLARI].sort());
      }
    });

    it('beyanlar ve faaliyet özellikleri formdaki gerçek alanlara karşılık gelir', () => {
      const durum = durumOku(ad);
      const { kadro, temelAlan } = durum.aday;
      const beyanKodlari = beyanAlanlari(kuralSetiJson, kadro, temelAlan).map((a) => a.kod);
      for (const kod of Object.keys(durum.aday.beyanlar)) expect(beyanKodlari, `beyan ${kod}`).toContain(kod);

      const kimlikler = new Set();
      for (const f of durum.faaliyetler) {
        expect(kimlikler.has(f.id)).toBe(false);
        kimlikler.add(f.id);
        const tur = kuralSetiJson.faaliyetTurleri.find((t) => t.kod === f.kod);
        if (!tur) continue; // yalnızca 06'daki bilinmeyen kod; aşağıda ayrıca denetlenir
        if (tur.secenekler.length > 0) {
          expect(tur.secenekler.map((s) => s.secenekKodu), `${f.id} seçenek`).toContain(f.secenek);
        } else {
          expect(f.secenek).toBeNull();
        }
        const adlar = formAlanlari(tur, kuralSetiJson, kadro, temelAlan).map((a) => a.ad);
        for (const anahtar of Object.keys(f.ozellikler)) expect(adlar, `${f.id} ozellikler.${anahtar}`).toContain(`ozellikler.${anahtar}`);
        if (f.baslicaEser) expect(adlar, `${f.id} başlıca eser`).toContain('baslicaEser');
        if ('eserKimligi' in f) expect(adlar, `${f.id} eser kimliği`).toContain('eserKimligi');
        if (adlar.includes('yazarSayisi')) expect(f.yazarSirasi).toBeLessThanOrEqual(f.yazarSayisi);
        else expect([f.yazarSayisi, f.yazarSirasi]).toEqual([1, 1]);
        if (f.tarih !== '') expect(f.tarih).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    });

    it('hesaplama hatasız çalışır ve beklenen sonucu verir', () => {
      const durum = durumOku(ad);
      expect(durum.aday.kadro).toBe(bek.kadro);
      expect(durum.aday.temelAlan).toBe(bek.alan);
      const { rapor, hata } = hesapla(ad);
      expect(hata).toBeNull();
      expect(rapor.genelToplam).toBe(bek.toplam);
      expect(rapor.kosulSonuclari).toHaveLength(bek.kosul);
      expect(rapor.kosulSonuclari.filter((k) => k.saglandi)).toHaveLength(bek.saglanan);
      expect(rapor.kosulSonuclari.filter((k) => !k.saglandi).map((k) => k.maddeNo)).toEqual(bek.eksik);
      expect(rapor.tumuSaglandi).toBe(bek.eksik.length === 0);
    });
  });

  it('bilinmeyen faaliyet kodu yalnızca 06, mükerrer kayıt uyarısı yalnızca 09 numaralı dosyada var', () => {
    const bilinen = new Set(kuralSetiJson.faaliyetTurleri.map((t) => t.kod));
    for (const ad of dosyalar) {
      const bilinmeyen = durumOku(ad).faaliyetler.filter((f) => !bilinen.has(f.kod));
      expect(bilinmeyen.map((f) => f.kod), ad).toEqual(ad.startsWith('06-') ? ['A-9z'] : []);
      const beklenenUyari = ad.startsWith('06-') ? 1 : ad.startsWith('09-') ? 3 : 0;
      expect(hesapla(ad).rapor.uyarilar, ad).toHaveLength(beklenenUyari);
    }
  });

  it('09: aynı eser, bildiri → makale ve aynı yayındaki atıf tek sayılır; C-2 dizin beyanı 11b / 11c ayrımını yapar', () => {
    const { rapor } = hesapla('09-beyan-tabanli-kurallar.json');
    expect(rapor.uyarilar.map((u) => [u.faaliyetId, u.tur, u.ilgiliId])).toEqual([
      ['ornek-002', 'MUKERRER_ESER', 'ornek-001'], // aynı makale farklı yazımla ikinci kez
      ['ornek-004', 'MUKERRER_ESER', 'ornek-005'], // bildiri sonra makale olarak yayımlanmış
      ['ornek-011', 'MUKERRER_ATIF', 'ornek-010'], // aynı esere aynı yayından atıf iki kayıtta
    ]);
    const puan = (id) => rapor.faaliyetler.find((f) => f.id === id);
    expect(puan('ornek-010')).toMatchObject({ hamPuan: 9, puan: 3 }); // atıf yapan tek yayın: 3 atıf → 1
    const kosul = (no) => rapor.kosulSonuclari.find((k) => k.maddeNo === no);
    expect(kosul('11b').kullanilanlar).toEqual(['ornek-006']); // BKCI / Scopus bölümü
    expect(kosul('11c').kullanilanlar).not.toContain('ornek-007'); // ECM bölümü (BKCI, Scopus) koşulunda sayılmaz
    expect(kosul('11d').kullanilanlar).toContain('ornek-007'); // ama B–F toplamında sayılır
  });

  it('kural seti damgası yalnızca 06 numaralı dosyada eski, diğerlerinde güncel', () => {
    for (const ad of dosyalar) {
      expect(durumOku(ad).kuralSetiGuncellenme, ad).toBe(ad.startsWith('06-') ? ESKI_DAMGA : GUNCEL_DAMGA);
    }
  });

  it('05: tavanlar uygulanır (G oransal, B toplantı, N-3 dönemsel, O kategori) ve Ek-1 çarpanları işler', () => {
    const { rapor } = hesapla('05-tavan-ornegi.json');
    const kirpilan = rapor.faaliyetler.filter((f) => f.puan < f.hamPuan);
    expect(kirpilan.map((f) => f.kod).sort()).toEqual(['B-1', 'G-1', 'N-3', 'O-1.1', 'O-10', 'O-4']);
    for (const f of kirpilan) expect(f.notlar.length).toBeGreaterThan(0);
    expect(rapor.kategoriToplamlari.G).toBe(130); // 60 atıf x 3 = 180; Doçent eşiği 650'nin %20'si
    expect(rapor.kategoriToplamlari.O).toBe(100);
    // Ek-1: A-1a (Q1, 60 puan) için yazar sayısı ve sırasına göre çarpanlar.
    expect(rapor.faaliyetler.filter((f) => f.kod === 'A-1a').map((f) => f.puan)).toEqual([60, 57, 45, 45, 30, 33, 18, 9, 3, 6]);
  });

  it('01: tüm koşullar sağlanır; 02: en az bir koşul eksik kalır; 04: yalnızca yabancı dil puanı eksiktir', () => {
    expect(hesapla('01-docent-muhendislik-sartlari-sagliyor.json').rapor.tumuSaglandi).toBe(true);
    expect(hesapla('02-docent-eksik-kosullar.json').rapor.kosulSonuclari.some((k) => !k.saglandi)).toBe(true);
    const eksikler = hesapla('04-dr-ogretim-uyesi.json').rapor.kosulSonuclari.filter((k) => !k.saglandi);
    expect(eksikler.map((k) => k.detay.beyanKodu)).toEqual(['DIL_PUANI']);
  });
});
