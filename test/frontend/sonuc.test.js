// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { kosulKarti } from '../../frontend/js/bilesenler/kosulKarti.js';
import { puanOnizleme } from '../../frontend/js/bilesenler/puanOnizleme.js';
import { HesaplamaMotoru, KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { DEGERLENDIRME_NOTU, sonucAdimi } from '../../frontend/js/sayfalar/hesap/sonuc.js';
import { dugme, gorunurMu, kuralSeti as kuralSetiJson } from './yardimcilar/ortam.js';

const kuralSeti = KuralSeti.jsondanOlustur(kuralSetiJson);
const veri = { ...kuralSetiJson, guncellenmeTarihi: '2026-11-25T14:32:00.000Z' };

const hesapla = (aday, faaliyetler) => new HesaplamaMotoru(kuralSeti).calistir(faaliyetler, aday).toJSON();

const docent = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' };
const makale = {
  id: 'a', kod: 'A-1a', baslik: 'Üç yazarlı makale', secenek: 'Q1', yazarSayisi: 3, yazarSirasi: 2, baslicaEser: true, tarih: '2022-01-01',
};
const bilinmeyen = { id: 'z', kod: 'Z-9', baslik: 'Eski kayıt' };

function ciz(aday, faaliyetler, ek = {}) {
  const rapor = hesapla(aday, faaliyetler);
  const jsonIndir = vi.fn();
  const gorunum = sonucAdimi({ veri, durum: { aday, faaliyetler }, rapor, hata: null, jsonIndir, ...ek });
  document.body.append(gorunum.kok);
  return { rapor, jsonIndir, gorunum };
}

/** Madde numarasıyla üst düzey (iç içe olmayan) koşul kartı. */
const kart = (maddeNo) =>
  [...document.querySelectorAll('.kosul-karti')].find((k) => k.querySelector('.kosul-basligi .cip').textContent === `Madde ${maddeNo}`);
const ustKartlar = () => [...document.querySelectorAll('.kosul-karti')].filter((k) => !k.parentElement.closest('.kosul-karti') && gorunurMu(k));
const tabloBul = (ad) => document.querySelector(`table[aria-label="${ad}"]`);

describe('Sonuç adımı', () => {
  it('uyarı, döküm ya da faaliyet olmayan raporda sayfaya "false"/"null" metni yazılmaz', () => {
    ciz(docent, []);
    ciz(docent, [makale]);
    const metinler = [];
    const gezgin = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (gezgin.nextNode()) metinler.push(gezgin.currentNode.textContent.trim());
    expect(metinler.filter((m) => ['false', 'null', 'undefined', 'NaN'].includes(m))).toEqual([]);
  });

  it('sağlanmayan koşulda mesaj ve eksik görünür, özet bandı eksik koşulu söyler', () => {
    const { rapor } = ciz(docent, [makale]);
    const kosul = rapor.kosulSonuclari.find((k) => k.maddeNo === '11g');
    const k = kart('11g');
    expect(k.dataset.durum).toBe('eksik');
    expect(k.querySelector('.kosul-eksik').textContent).toContain(kosul.mesaj);
    expect(k.querySelector('.kosul-eksik').textContent).toMatch(/Eksik: /);
    const bant = document.querySelector('.ozet-bandi');
    expect(bant.textContent).toContain('Eksik koşul var');
    expect(bant.textContent).toMatch(/\d+ \/ \d+ koşul sağlandı/);
    expect(bant.textContent).toContain('KTÜN');
    expect(bant.textContent).toContain('Kural seti güncellenme: 25.11.2026');
    expect(bant.textContent).toMatch(/Rapor tarihi: \d{2}\.\d{2}\.\d{4}/);
    expect(bant.querySelector('.aday-ozeti').textContent).toBe('Doçent — Mühendislik');
  });

  it('dairesel ilerleme durumu yansıtır; oran CSS değişkeniyle verilir', () => {
    const { rapor } = ciz(docent, [makale]);
    const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
    const halka = document.querySelector('[role="progressbar"].halka');
    expect(halka.getAttribute('aria-label')).toBe(`${rapor.kosulSonuclari.length} koşuldan ${saglanan} tanesi sağlandı`);
    expect(halka.style.getPropertyValue('--oran')).not.toBe('');
    expect(halka.hasAttribute('style')).toBe(true); // CSSOM ile yazılır, setAttribute kullanılmaz
  });

  it('başlıca eser koşulunda uymayan eserin nedeni ayrıntılarda görünür', () => {
    ciz(docent, [makale]);
    const metinler = [...document.querySelectorAll('.kosul-detay p')].map((p) => p.textContent);
    expect(metinler.some((m) => /Üç yazarlı makale \(A-1a\): tek yazarlı değil/.test(m))).toBe(true);
  });

  it('Madde 7 alt sonuçları iç içe kartlar olarak listelenir', () => {
    const { rapor } = ciz(docent, [makale]);
    const madde7 = rapor.kosulSonuclari.find((k) => k.maddeNo === '7');
    expect(madde7.altSonuclar.length).toBeGreaterThan(0);
    expect(kart('7').querySelectorAll('.kosul-karti').length).toBe(madde7.altSonuclar.length);
  });

  it('ikameli koşulda ana + ikame görünür; Madde 8 atama yılı eksikliğini söyler', () => {
    ciz(docent, [makale]);
    expect([...document.querySelectorAll('.kosul-detay p')].some((p) => /Ana \+ ikame: 0 \+ 0/.test(p.textContent))).toBe(true);
    document.body.innerHTML = '';
    ciz({ ...docent, kadro: 'DR_OGR_YENIDEN' }, []);
    expect([...document.querySelectorAll('.kosul-detay p')].some((p) => p.textContent === 'Son atama yılı beyanı girilmemiş')).toBe(true);
  });

  it('sayılan faaliyetler ayrıntılar bölümünde, varsayılan gizli; düğme aria-expanded ile açar', () => {
    ciz(docent, [{ ...makale, id: 'b', baslik: 'Tek yazarlı', yazarSayisi: 1, yazarSirasi: 1 }]);
    const liste = [...document.querySelectorAll('.sayilan-liste')].find((l) => l.textContent.includes('Tek yazarlı (A-1a)'));
    const detay = liste.closest('.kosul-detay');
    expect(detay.hidden).toBe(true);
    const d = detay.parentElement.querySelector(':scope > .kosul-detay__dugme');
    expect(d.textContent.trim()).toBe('Ayrıntıları göster');
    expect(d.getAttribute('aria-controls')).toBe(detay.id);
    expect(d.classList.contains('yazdirma-gizle')).toBe(true);
    d.click();
    expect(detay.hidden).toBe(false);
    expect(d.getAttribute('aria-expanded')).toBe('true');
    expect(d.textContent.trim()).toBe('Ayrıntıları gizle');
    expect(liste.textContent).toMatch(/— \d+(,\d+)? puan/);
  });

  it('tanımsız kodlu (eski kayıttan gelen) faaliyet uyarılar bölümünde listelenir', () => {
    ciz(docent, [makale, bilinmeyen]);
    const uyarilar = document.querySelector('[role="region"][aria-label="Uyarılar"]');
    expect(uyarilar.textContent).toContain('Hesaba katılmayan faaliyetler');
    expect(uyarilar.textContent).toContain('Eski kayıt (Z-9): Bilinmeyen faaliyet kodu: Z-9');
  });

  it('faaliyet tablosu tarihi GG.AA.YYYY gösterir', () => {
    ciz(docent, [makale]);
    expect(tabloBul('Rapordaki faaliyetler').textContent).toContain('01.01.2022');
  });

  it('resmî değerlendirme notu gösterilir', () => {
    ciz(docent, []);
    expect(document.querySelector('.degerlendirme-notu').textContent).toBe(DEGERLENDIRME_NOTU);
    expect(DEGERLENDIRME_NOTU).toBe('Hesaplamalar kullanıcının kendi beyanına dayanır, belge kontrolü yapılmaz. Resmî değerlendirmenin yerini tutmaz.');
  });

  it('yazdır düğmesi window.print çağırır; JSON indir kural seti tarihini iletir; Faaliyetlere dön geri çağırır', () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const don = vi.fn();
    const { jsonIndir } = ciz(docent, [], { onFaaliyetlereDon: don });
    dugme('Yazdır / PDF').click();
    expect(print).toHaveBeenCalledTimes(1);
    dugme('JSON indir').click();
    expect(jsonIndir).toHaveBeenCalledWith('2026-11-25T14:32:00.000Z');
    dugme('Faaliyetlere dön').click();
    expect(don).toHaveBeenCalledTimes(1);
  });

  it('hata ya da rapor yoksa yalnızca ilgili uyarı görünür', () => {
    document.body.append(sonucAdimi({ veri, durum: { aday: docent, faaliyetler: [] }, rapor: null, hata: 'Bozuk', jsonIndir: vi.fn() }).kok);
    expect(document.body.textContent).toBe('Bozuk');
    document.body.innerHTML = '';
    document.body.append(sonucAdimi({ veri, durum: { aday: {}, faaliyetler: [] }, rapor: null, hata: null, jsonIndir: vi.fn() }).kok);
    expect(document.body.textContent).toBe('Rapor için kadro ve temel alan seçilmelidir.');
  });
});

describe('Süzgeç ve döküm', () => {
  it('süzgeç doğru sayıda kart gösterir; gizlenenler DOM\'da kalır (baskıda görünür)', () => {
    const { rapor } = ciz(docent, [makale]);
    const toplam = rapor.kosulSonuclari.length;
    const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
    expect(saglanan).toBeGreaterThan(0);
    expect(saglanan).toBeLessThan(toplam);
    expect(ustKartlar()).toHaveLength(toplam);
    const grup = document.querySelector('[role="group"][aria-label="Koşul süzgeci"]');
    dugme('Eksik olanlar', grup).click();
    expect(dugme('Eksik olanlar', grup).getAttribute('aria-pressed')).toBe('true');
    expect(ustKartlar()).toHaveLength(toplam - saglanan);
    expect(document.querySelectorAll('.suzgec-gizli')).toHaveLength(saglanan);
    dugme('Sağlananlar', grup).click();
    expect(ustKartlar()).toHaveLength(saglanan);
    dugme('Tümü', grup).click();
    expect(ustKartlar()).toHaveLength(toplam);
  });

  it('süzgece uyan koşul yoksa bilgi gösterir', () => {
    ciz(docent, []);
    const grup = document.querySelector('[role="group"][aria-label="Koşul süzgeci"]');
    dugme('Sağlananlar', grup).click();
    const bos = [...document.querySelectorAll('.uyari-kutusu')].find((u) => u.textContent === 'Bu süzgece uyan koşul yok.');
    expect(gorunurMu(bos)).toBe(ustKartlar().length === 0);
  });

  it('faaliyet dökümü kategori toplamlarını gösterir; kural setinde olmayan tür "?" altında toplanır', () => {
    ciz(docent, [makale, bilinmeyen]);
    const hucreler = [...tabloBul('Kategori toplamları').querySelectorAll('tbody td:first-child')].map((t) => t.textContent);
    expect(hucreler.some((h) => /^A( —|$)/.test(h))).toBe(true);
    expect(hucreler).toContain('? — Kural setinde olmayan türler');
    expect(hucreler.some((h) => /^Z( —|$)/.test(h))).toBe(false);
  });
});

describe('Eksik tarih ipucu', () => {
  const profesor = { kadro: 'PROFESOR', temelAlan: 'MUH', doktoraTarihi: '2005-06-01', docentlikTarihi: '' };
  const IPUCU = 'Doçentlik tarihi girilmediği için bu koşulda faaliyet sayılmıyor';

  it('doçentlik tarihi boşken tarih sınırlı sağlanmayan koşulda ipucu gösterir', () => {
    const { rapor } = ciz(profesor, [makale]);
    expect(rapor.kosulSonuclari.find((k) => k.maddeNo === '13d').saglandi).toBe(false);
    expect(kart('13d').textContent).toContain(IPUCU);
    expect(kart('13a').textContent).not.toContain(IPUCU);
  });

  it('tarih girilmişse ipucu yoktur', () => {
    ciz({ ...profesor, docentlikTarihi: '2015-01-01' }, [makale]);
    expect(document.body.textContent).not.toContain(IPUCU);
  });
});

describe('KosulKarti', () => {
  const kosul = (ek) => ({
    maddeNo: '7', aciklama: 'Birinden biri', gerekli: 1, mevcut: 1, saglandi: true, eksik: 0, mesaj: '', kullanilanlar: [], detay: {}, altSonuclar: [], ...ek,
  });

  it('sağlayan alt koşulu "Madde <no>" olarak yazar', () => {
    document.body.append(kosulKarti({ sonuc: kosul({ detay: { saglayan: '7b' } }), faaliyetler: [] }));
    expect(document.querySelector('.kosul-detay p').textContent).toBe('Sağlayan: Madde 7b');
  });

  it('durum yalnız renkle değil ✓/✗ ve ekran okuyucu metniyle de verilir; açıklama odaklanabilir', () => {
    document.body.append(kosulKarti({ sonuc: kosul({ saglandi: false, eksik: 1, mesaj: 'Eksik' }), faaliyetler: [] }));
    const isaret = document.querySelector('.durum-isareti');
    expect(isaret.textContent).toBe('✗Sağlanmadı');
    expect(isaret.querySelector('[aria-hidden="true"]').textContent).toBe('✗');
    const aciklama = document.querySelector('.kosul-basligi__metin');
    expect(aciklama.getAttribute('tabindex')).toBe('0');
    expect(aciklama.getAttribute('title')).toBe('Birinden biri');
  });

  it('yinelenen faaliyet kimliği sorun çıkarmaz', () => {
    document.body.append(
      kosulKarti({ sonuc: kosul({ kullanilanlar: ['a', 'a'] }), faaliyetler: [{ id: 'a', kod: 'A-1a', baslik: 'Makale', puan: 10 }] }),
    );
    expect(document.querySelectorAll('.sayilan-liste li')).toHaveLength(2);
  });
});

describe('PuanOnizleme', () => {
  const metin = (f, ks = kuralSeti) => puanOnizleme(f, ks).textContent;

  it('formül metnini tavanlardan önceki puanla birlikte gösterir', () => {
    const m = metin({ kod: 'A-1a', secenek: 'Q1', yazarSayisi: 4, yazarSirasi: 2, baslik: 'x' });
    expect(m).toContain('tavanlardan önce');
    expect(m).toContain('60 × 0,40 = 24,00');
    expect(m).toContain('24');
  });

  it('motor hata verirse hata metnini uyarı olarak gösterir', () => {
    const kutu = puanOnizleme({ kod: 'A-1a', secenek: 'yok' }, kuralSeti);
    expect(kutu.classList.contains('uyari-kutusu--uyari')).toBe(true);
    expect(kutu.textContent).toContain('A-1a için tanımsız seçenek: yok');
    expect(metin({ kod: 'Z-9' })).toContain('Bilinmeyen faaliyet kodu: Z-9');
  });

  it('motorun beklenmeyen hatası formu çökertmez', () => {
    const bozuk = { faaliyetTuru() { throw new Error('Rol tablosu eksik'); } };
    expect(metin({ kod: 'K-3' }, bozuk)).toContain('Rol tablosu eksik');
  });
});
