// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { beyanAlanlari } from '../frontend/js/hesap/beyanAlanlari.js';
import { adimEksikleri } from '../frontend/js/hesap/eksikler.js';
import { aciklamaKodu } from '../frontend/js/hesap/etiketler.js';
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
const GUNCEL_DAMGA = '2026-12-26T14:00:00.000Z';
const ESKI_DAMGA = '2026-10-01T09:00:00.000Z';

const BEKLENEN = {
  '01-docent-muhendislik-tam.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 667.5, saglanan: 10, kosul: 10, eksik: [], faaliyet: 17 },
  '02-docent-sosyal-toefl.json': { kadro: 'DOCENT', alan: 'MIM_SOS_SAG', toplam: 660, saglanan: 10, kosul: 10, eksik: [], faaliyet: 20 },
  '03-profesor-muhendislik-tam.json': { kadro: 'PROFESOR', alan: 'MUH', toplam: 1033.5, saglanan: 10, kosul: 10, eksik: [], faaliyet: 18 },
  '04-profesor-docentlik-sonrasi-eser-eksik.json': { kadro: 'PROFESOR', alan: 'MUH', toplam: 1033.5, saglanan: 9, kosul: 10, eksik: ['13a'], faaliyet: 18 },
  '05-dr-ogretim-uyesi-tam.json': { kadro: 'DR_OGR_UYESI', alan: 'MUH', toplam: 280.5, saglanan: 10, kosul: 10, eksik: [], faaliyet: 10 },
  '06-dr-ogretim-uyesi-doktora-tezi-eksik.json': { kadro: 'DR_OGR_UYESI', alan: 'MUH', toplam: 280.5, saglanan: 9, kosul: 10, eksik: ['9d'], faaliyet: 10 },
  '07-ikinci-adimda-eksik.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 105, saglanan: 2, kosul: 10, eksik: ['7', '11a', '11b', '11c', '11d', '11g', '11h', '11i'], faaliyet: 2 },
  '08-yeniden-atama.json': { kadro: 'DR_OGR_YENIDEN', alan: 'MIM_SOS_SAG', toplam: 115, saglanan: 1, kosul: 1, eksik: [], faaliyet: 6 },
  '09-tavanlar-ve-mukerrer-kayitlar.json': { kadro: 'DOCENT', alan: 'MIM_SOS_SAG', toplam: 793, saglanan: 10, kosul: 10, eksik: [], faaliyet: 24 },
  '10-eski-surum-ve-gecersiz-kod.json': { kadro: 'DOCENT', alan: 'MUH', toplam: 79, saglanan: 4, kosul: 10, eksik: ['11a', '11c', '11d', '11e', '11g', '11h'], faaliyet: 3 },
  '11-profesor-sosyal-aciklamali-tam.json': { kadro: 'PROFESOR', alan: 'MIM_SOS_SAG', toplam: 859.5, saglanan: 11, kosul: 11, eksik: [], faaliyet: 18 },
  '12-eksik-ilerleme-toplu-liste.json': { kadro: 'DR_OGR_UYESI', alan: 'MIM_SOS_SAG', toplam: 94, saglanan: 1, kosul: 9, eksik: ['7', '10a', '10c', '10d', '10e', '10f', '10g', '10h'], faaliyet: 5 },
};

/** Dil sınavı alanının (DIL_PUANI) birlikte yazdığı beyanlar. */
const DIL_BEYANLARI = ['DIL_SINAVI', 'DIL_SINAV_TARIHI', 'DIL_DUZEYI', 'DIL_GECERLILIK_SONU'];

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
      const beyanKodlari = beyanAlanlari(kuralSetiJson, kadro, temelAlan).flatMap((a) => [a.kod, aciklamaKodu(a.kod), ...(a.detaylar ?? []).map((d) => d.kod)]);
      if (beyanKodlari.includes('DIL_PUANI')) beyanKodlari.push(...DIL_BEYANLARI);
      for (const kod of Object.keys(durum.aday.beyanlar)) expect(beyanKodlari, `beyan ${kod}`).toContain(kod);

      const kimlikler = new Set();
      for (const f of durum.faaliyetler) {
        expect(kimlikler.has(f.id)).toBe(false);
        kimlikler.add(f.id);
        const tur = kuralSetiJson.faaliyetTurleri.find((t) => t.kod === f.kod);
        if (!tur) continue; // yalnızca 10'daki bilinmeyen kod; aşağıda ayrıca denetlenir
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

  it('bilinmeyen faaliyet kodu yalnızca 10, mükerrer kayıt uyarısı yalnızca 09 numaralı dosyada var', () => {
    const bilinen = new Set(kuralSetiJson.faaliyetTurleri.map((t) => t.kod));
    for (const ad of dosyalar) {
      const bilinmeyen = durumOku(ad).faaliyetler.filter((f) => !bilinen.has(f.kod));
      expect(bilinmeyen.map((f) => f.kod), ad).toEqual(ad.startsWith('10-') ? ['A-9z'] : []);
      const beklenenUyari = ad.startsWith('10-') ? 1 : ad.startsWith('09-') ? 3 : 0;
      expect(hesapla(ad).rapor.uyarilar, ad).toHaveLength(beklenenUyari);
    }
  });

  it('kural seti damgası yalnızca 10 numaralı dosyada eski, diğerlerinde güncel', () => {
    for (const ad of dosyalar) {
      expect(durumOku(ad).kuralSetiGuncellenme, ad).toBe(ad.startsWith('10-') ? ESKI_DAMGA : GUNCEL_DAMGA);
    }
  });

  const kosulBul = (ad, no) => hesapla(ad).rapor.kosulSonuclari.find((k) => k.maddeNo === no);

  it('04: 03 ile tek farkı üçüncü başlıca eserin doçentlikten önce olmasıdır', () => {
    const durumlar = (ad) => kosulBul(ad, '13a').detay.tarihAnalizi.eserler.map((e) => e.durum);
    expect(durumlar('03-profesor-muhendislik-tam.json')).toEqual(expect.arrayContaining(['once', 'once', 'sonra']));
    expect(durumlar('04-profesor-docentlik-sonrasi-eser-eksik.json')).toEqual(['once', 'once', 'once']);
  });

  it('06: tezden iki faaliyet var ama hiçbiri doktora tezinden değil', () => {
    expect(kosulBul('06-dr-ogretim-uyesi-doktora-tezi-eksik.json', '9d')).toMatchObject({ mevcut: 2, gerekli: 2, detay: { altSartMevcut: 0 } });
  });

  it('07: post-doktora 6 aydan kısa, KPDS süresi dolmuş', () => {
    const ad = '07-ikinci-adimda-eksik.json';
    expect(kosulBul(ad, '7').altSonuclar.find((a) => a.maddeNo === '7.2')).toMatchObject({ mevcut: 4, gerekli: 6, saglandi: false });
    expect(kosulBul(ad, '11i').detay.dilSinavi).toMatchObject({ durum: 'SURESI_DOLMUS', karsilik: 88 });
  });

  it('sınav türüne göre denk puan: 02 TOEFL 94 → 75, 03 YÖKDİL, 05 Goethe C1 Gut → 75', () => {
    expect(kosulBul('02-docent-sosyal-toefl.json', '12i').mevcut).toBe(75);
    expect(kosulBul('03-profesor-muhendislik-tam.json', '13g').mevcut).toBe(81.25);
    expect(kosulBul('05-dr-ogretim-uyesi-tam.json', '9h').mevcut).toBe(75);
  });

  it('12: iki adımın eksikleri, nedenleriyle birlikte listelenir', () => {
    const durum = durumOku('12-eksik-ilerleme-toplu-liste.json');
    const girdi = { ...durum, rapor: hesapla('12-eksik-ilerleme-toplu-liste.json').rapor, turler: kuralSetiJson.faaliyetTurleri };
    const [ikinci, ucuncu] = [adimEksikleri(1, girdi), adimEksikleri(2, girdi)];
    expect(ikinci.map((e) => [e.ad, e.nedenler])).toEqual([
      ['Doktora tarihi', ['Tarih girilmedi']],
      ['Madde 7', ['Yayın tarihi girilmedi', 'Açıklama girilmedi']],
      ['Yabancı dil sınavı (Madde 10h)', [
        'Bu koşul için gerekli puan 65, mevcut puanınız 55.', 'TOEFL iBT puanınız (70) 55 puan olarak sayılıyor, 23.08.2030 tarihine kadar geçerli',
      ]],
    ]);
    expect(ucuncu.map((e) => e.ad)).toEqual(['Kantin denetimlerinin sonuçları (D-1)', 'Madde 10a', 'Madde 10c', 'Madde 10d', 'Madde 10e', 'Madde 10f', 'Madde 10g']);
    expect(ucuncu[0].nedenler).toEqual(['01.01.1970 öncesi seçilemez']);
    for (const e of ucuncu) expect(e.nedenler.length, e.ad).toBeGreaterThan(0);
  });

  it('08: son atamadan önceki yayın sayılmaz, H-1 ve G en çok 5 puandır', () => {
    const ad = '08-yeniden-atama.json';
    expect(kosulBul(ad, '8')).toMatchObject({ gerekli: 75, mevcut: 75 });
    expect(kosulBul(ad, '8').kullanilanlar).not.toContain('ornek-001');
    expect(hesapla(ad).rapor.kategoriToplamlari).toMatchObject({ H: 5, G: 5 });
  });

  it('09: mükerrer kayıtlar elenir; tavanlar uygulanır; C-2 yalnız BKCI / Scopus beyanıyla 12c’de sayılır', () => {
    const { rapor } = hesapla('09-tavanlar-ve-mukerrer-kayitlar.json');
    expect(rapor.uyarilar.map((u) => [u.faaliyetId, u.tur, u.ilgiliId])).toEqual([
      ['ornek-002', 'MUKERRER_ESER', 'ornek-001'], // aynı makale büyük harfle ve bağlantı biçimindeki DOI ile
      ['ornek-005', 'MUKERRER_ESER', 'ornek-006'], // bildiri sonra makale olarak yayımlanmış
      ['ornek-019', 'MUKERRER_ATIF', 'ornek-018'], // aynı esere aynı yayından atıf iki kayıtta
    ]);
    const kirpilan = rapor.faaliyetler.filter((f) => f.puan < f.hamPuan);
    expect(kirpilan.map((f) => [f.kod, f.hamPuan, f.puan])).toEqual([
      ['E-1', 13, 0], // aynı toplantıdaki 3. bildiri
      ['G-1', 9, 3], // tek yayından 3 atıf → 1
      ['G-1', 165, 127], // G toplamı 650 eşiğinin %20'si: 130
      ['N-3', 60, 40], // yılda en çok 4
      ['O-1.1', 70, 50], // yılda en çok 10 hakemlik
      ['O-10', 30, 10], // O toplamı en çok 100
    ]);
    for (const f of kirpilan) expect(f.notlar.length).toBeGreaterThan(0);
    const sayilanlar = rapor.kosulSonuclari.flatMap((k) => (['12b', '12c'].includes(k.maddeNo) ? k.kullanilanlar : []));
    const kod = (secenek) => durumOku('09-tavanlar-ve-mukerrer-kayitlar.json').faaliyetler.find((f) => f.kod === 'C-2' && f.secenek === secenek).id;
    expect(sayilanlar).not.toContain(kod('ecmPqecJstorDoab'));
  });
});
