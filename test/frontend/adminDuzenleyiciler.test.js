// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baslat as puanlarBaslat } from '../../frontend/js/admin/puanlar.js';
import { baslat as ek1Baslat } from '../../frontend/js/admin/ek1.js';
import { baslat as tavanlarBaslat } from '../../frontend/js/admin/tavanlar.js';
import { baslat as kosullarBaslat } from '../../frontend/js/admin/kosullar.js';
import { sayiCoz, sayiYaz, hataMetni } from '../../frontend/js/admin/yardimcilar.js';
import {
  acikPencere, alan, alanVarMi, bekle, bekleyene, dugme, gorunurMu, kuralSeti, kuralSetiKopya, metinBul, yanit, yaz,
} from './yardimcilar/ortam.js';
import { ANAHTAR, adminOrtaminiSifirla, adminSayfasiAc, bildirimMetni, kuralSetiSunucusu, tusBas } from './yardimcilar/admin.js';

const turA1a = kuralSeti.faaliyetTurleri.find((t) => t.kod === 'A-1a');
const secenekA1a = turA1a.secenekler[0];
const puanAdi = `A-1a ${secenekA1a.etiket} puanı`;

beforeEach(() => {
  adminOrtaminiSifirla();
  sessionStorage.setItem(ANAHTAR, 'tok');
});

/** Yazar, sonra odağı alandan alır (blur). */
function yazVeAyril(girdi, deger) {
  girdi.focus();
  yaz(girdi, deger);
  girdi.blur();
}

describe('Yardımcılar', () => {
  it('sayıyı virgüllü yazar ve virgül/nokta ondalıklı sayıyı çözer', () => {
    expect(sayiYaz(0.95)).toBe('0,95');
    expect(sayiCoz('0,25')).toBe(0.25);
    expect(sayiCoz(' 12.5 ')).toBe(12.5);
    expect(sayiCoz('-1')).toBeNull();
    expect(sayiCoz('1,5', true)).toBeNull();
    expect(sayiCoz('abc')).toBeNull();
  });
  it('sunucu hatasına ayrıntıdaki alan yollarını ekler', () => {
    expect(hataMetni({ mesaj: 'Geçersiz', ayrinti: ['oran', { message: 'esik' }] })).toBe('Geçersiz: oran, esik');
    expect(hataMetni({})).toBe('Kaydedilemedi.');
  });
});

describe('Puanlar sayfası', () => {
  it('bilgi notunu gösterir ve faaliyetleri kategoriye göre gruplar', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    expect(metinBul('Değişiklikler kaydedildiği anda geçerli olur')).toHaveLength(1);
    expect(document.querySelector('h1').textContent).toBe('Puanlar');
    expect([...document.querySelectorAll('h2')].map((h) => h.textContent)).toContain('A · Uluslararası Çalışmalar');
    expect(alan(puanAdi).value).toBe('90');
    expect(document.querySelector('table[aria-label="A puanları"]')).not.toBeNull();
  });

  it('puan hücresi Enter ile kaydedilir: doğru PATCH gider, tablo güncellenir, "Kaydedildi" bildirilir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, '95,5');
    tusBas(girdi, 'Enter');
    await bekleyene(() => yazmalar.length === 1 && bildirimMetni());
    expect(yazmalar).toEqual([
      { yol: `/api/admin/puan-secenekleri/${secenekA1a.id}`, method: 'PATCH', govde: { puan: 95.5 }, yetki: 'Bearer tok' },
    ]);
    await bekleyene(() => alan(puanAdi).value === '95,5' && !alan(puanAdi).readOnly);
    expect(bildirimMetni()).toBe('Kaydedildi');
  });

  it('başarısız kayıttan sonra "Kaydedildi" bildirimi çıkmaz, hata görünür', async () => {
    kuralSetiSunucusu({ hata: { durum: 400, govde: { hata: 'Geçersiz' } } });
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, '95');
    tusBas(girdi, 'Enter');
    await bekleyene(() => document.querySelector('#sayfa-icerigi [role="alert"]'));
    expect(document.querySelector('#sayfa-icerigi [role="alert"]').textContent).toContain('A-1a %10’luk dilim: Geçersiz');
    expect(bildirimMetni()).toBe('');
  });

  it('kayıt sürerken ikinci Enter aynı puanı yeniden göndermez; alan salt okunurdur', async () => {
    const { yazmalar, fetchSahte } = kuralSetiSunucusu();
    const gercek = fetchSahte.getMockImplementation();
    let birak;
    const bekleme = new Promise((coz) => { birak = coz; });
    fetchSahte.mockImplementation(async (yol, secenek = {}) => {
      if ((secenek.method ?? 'GET') !== 'GET') await bekleme;
      return gercek(yol, secenek);
    });
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, '95');
    tusBas(girdi, 'Enter');
    expect(girdi.readOnly).toBe(true);
    tusBas(girdi, 'Enter');
    girdi.dispatchEvent(new Event('blur'));
    birak();
    await bekleyene(() => alan(puanAdi).value === '95' && !alan(puanAdi).readOnly);
    expect(yazmalar).toHaveLength(1);
  });

  it('Escape değişikliği iptal eder ve istek atmaz', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, '12');
    tusBas(girdi, 'Escape');
    expect(girdi.value).toBe('90');
    girdi.dispatchEvent(new Event('blur'));
    await bekle(10);
    expect(yazmalar).toHaveLength(0);
  });

  it('sunucu 400 dönerse gerekçe görünür ve hücre eski değere döner', async () => {
    kuralSetiSunucusu({ hata: { govde: { hata: 'En fazla iki ondalık basamak' } } });
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, '91,333');
    tusBas(girdi, 'Enter');
    await bekleyene(() => metinBul(/En fazla iki ondalık basamak/).length > 0);
    await bekleyene(() => alan(puanAdi).value === '90');
  });

  it('geçersiz puan istek atmadan uyarı verir ve hata kapatılabilir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const girdi = alan(puanAdi);
    yaz(girdi, 'abc');
    tusBas(girdi, 'Enter');
    expect(metinBul('A-1a %10’luk dilim: geçerli bir puan girin')).toHaveLength(1);
    expect(girdi.value).toBe('90');
    expect(yazmalar).toHaveLength(0);
    dugme('Kapat').click();
    expect(metinBul(/geçerli bir puan girin/)).toHaveLength(0);
  });

  it('odak kaybında değişen geçerli puan kaydedilir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    yazVeAyril(alan(puanAdi), '88');
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0].govde).toEqual({ puan: 88 });
  });

  it('kod ya da ada göre arama yapar; eşleşme yoksa ileti gösterir', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const turB1 = kuralSeti.faaliyetTurleri.find((t) => t.kod === 'B-1');
    const b1Adi = `B-1 ${turB1.secenekler[0]?.etiket ?? ''} puanı`;
    expect(alanVarMi(b1Adi)).toBe(true);
    yaz(alan('Kod ya da ad ile ara'), 'A-1a');
    expect(alanVarMi(b1Adi)).toBe(false);
    expect(alanVarMi(puanAdi)).toBe(true);
    const bBolumu = [...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent.startsWith('B ·'));
    expect(gorunurMu(bBolumu)).toBe(false);
    yaz(alan('Kod ya da ad ile ara'), 'yok-böyle-bir-tür');
    expect(metinBul('Eşleşen faaliyet türü yok.')).toHaveLength(1);
  });

  it('aktif anahtarı türü pasifleştirir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const anahtar = document.querySelector('[role="switch"][aria-label="A-1a aktif"]');
    expect(anahtar.checked).toBe(true);
    anahtar.click();
    await bekleyene(() => yazmalar.length === 1);
    await bekleyene(() => !anahtar.disabled);
    expect(anahtar.checked).toBe(false);
    expect(anahtar.closest('tr').classList.contains('admin-pasif')).toBe(true);
    expect(yazmalar[0]).toMatchObject({ yol: `/api/admin/faaliyet-turleri/${turA1a.id}`, govde: { aktif: false } });
  });

  it('anahtar hatasında eski duruma döner ve gerekçe görünür', async () => {
    kuralSetiSunucusu({ hata: { govde: { hata: 'Olmadı' } } });
    await adminSayfasiAc('index', puanlarBaslat);
    const anahtar = document.querySelector('[role="switch"][aria-label="A-1a aktif"]');
    anahtar.click();
    await bekleyene(() => metinBul('A-1a: Olmadı').length === 1);
    expect(anahtar.checked).toBe(true);
  });

  it('yöntem parametrelerinin sayısal alanları açılır panelde düzenlenir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    const tur = kuralSeti.faaliyetTurleri.find((t) => t.puanlamaYontemi === 'SECENEKLI' && t.yontemParametreleri.ikinciDanismanCarpani === 0.5);
    await adminSayfasiAc('index', puanlarBaslat);
    const ac = dugme(`${tur.kod} parametreleri`);
    expect(ac.getAttribute('aria-expanded')).toBe('false');
    expect(alanVarMi(`${tur.kod} ikinciDanismanCarpani`)).toBe(false);
    ac.click();
    expect(ac.getAttribute('aria-expanded')).toBe('true');
    const girdi = alan(`${tur.kod} ikinciDanismanCarpani`);
    yaz(girdi, '0,25');
    girdi.form.requestSubmit();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0]).toMatchObject({
      yol: `/api/admin/faaliyet-turleri/${tur.id}`,
      govde: { yontemParametreleri: { ikinciDanismanCarpani: 0.25 } },
    });
    await bekleyene(() => alan(`${tur.kod} ikinciDanismanCarpani`).value === '0,25');
    // Panel kapanınca düzenleyici kaldırılır.
    ac.click();
    expect(alanVarMi(`${tur.kod} ikinciDanismanCarpani`)).toBe(false);
  });

  it('yazma sonrası güncel veri gelince başka hücrede yazılmakta olan değer korunur', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('index', puanlarBaslat);
    const ikinci = alan(`A-1a ${turA1a.secenekler[1].etiket} puanı`);
    yaz(ikinci, '61');
    const girdi = alan(puanAdi);
    yaz(girdi, '91');
    tusBas(girdi, 'Enter');
    await bekleyene(() => alan(puanAdi).value === '91' && !alan(puanAdi).readOnly);
    expect(alan(`A-1a ${turA1a.secenekler[1].etiket} puanı`)).toBe(ikinci);
    expect(ikinci.value).toBe('61');
  });
});

describe('Ek-1 sayfası', () => {
  it('satır ekler ve tüm tabloyu PUT eder', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('ek1', ek1Baslat);
    const son = kuralSeti.yazarCarpanlari[kuralSeti.yazarCarpanlari.length - 1];
    const onceki = kuralSeti.yazarCarpanlari.length;
    dugme('Satır ekle').click();
    expect(alan(`Satır ${onceki + 1} en az`).value).toBe(String(son.yazarSayisiMin + 1));
    expect(alan(`Satır ${onceki} en çok`).value).toBe(String(son.yazarSayisiMin));
    yaz(alan(`Satır ${onceki + 1} ilk isim`), '0,1');
    dugme('Kaydet').click();
    await bekleyene(() => yazmalar.length === 1);
    const { yol, method, govde } = yazmalar[0];
    expect(yol).toBe('/api/admin/yazar-carpanlari');
    expect(method).toBe('PUT');
    expect(govde).toHaveLength(onceki + 1);
    expect(govde[0]).toEqual({ yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null });
    expect(govde[onceki - 1]).toEqual({ yazarSayisiMin: son.yazarSayisiMin, yazarSayisiMax: son.yazarSayisiMin, ilkIsim: son.ilkIsim, digerleri: son.digerleri });
    expect(govde[onceki]).toMatchObject({ yazarSayisiMin: son.yazarSayisiMin + 1, yazarSayisiMax: null, ilkIsim: 0.1 });
    await bekleyene(() => bildirimMetni() === 'Kaydedildi');
  });

  it('son satır silinince yeni son satır açık uçlu olur; tek satır kalınca silme kapalıdır', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('ek1', ek1Baslat);
    const n = kuralSeti.yazarCarpanlari.length;
    dugme(`Satır ${n} sil`).click();
    expect(alanVarMi(`Satır ${n} en az`)).toBe(false);
    expect(alan(`Satır ${n - 1} en çok`).value).toBe('');
    for (let i = n - 1; i > 1; i -= 1) dugme(`Satır ${i} sil`).click();
    expect(dugme('Satır 1 sil').disabled).toBe(true);
  });

  it('geçersiz sayıda istek atmaz; "Değişiklikleri geri al" kayıtlı tabloya döner', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('ek1', ek1Baslat);
    yaz(alan('Satır 2 ilk isim'), 'x');
    dugme('Kaydet').click();
    expect(metinBul('Satır 2: geçerli bir sayı girin')).toHaveLength(1);
    expect(yazmalar).toHaveLength(0);
    dugme('Değişiklikleri geri al').click();
    expect(alan('Satır 2 ilk isim').value).toBe('0,95');
    expect(metinBul('Satır 2: geçerli bir sayı girin')).toHaveLength(0);
  });

  it('sunucunun 400 gerekçesini tablonun üstünde gösterir ve girilenleri korur', async () => {
    kuralSetiSunucusu({ hata: { govde: { hata: 'Yazar çarpanı aralıkları geçersiz: 3 yazar için satır yok' } } });
    await adminSayfasiAc('ek1', ek1Baslat);
    yaz(alan('Satır 2 ilk isim'), '0,9');
    dugme('Kaydet').click();
    await bekleyene(() => metinBul(/3 yazar için satır yok/).length === 1);
    expect(alan('Satır 2 ilk isim').value).toBe('0,9');
    expect(dugme('Kaydet').disabled).toBe(false);
  });

  it('kaydedilmemiş düzenleme işaretlenir, kaydedince kalkar', async () => {
    kuralSetiSunucusu();
    const { baglam } = await adminSayfasiAc('ek1', ek1Baslat);
    expect(baglam.kaydedilmemis.mesajlar()).toEqual([]);
    yaz(alan('Satır 2 ilk isim'), '0,9');
    expect(baglam.kaydedilmemis.mesajlar()).toEqual(['Ek-1 tablosunda kaydedilmemiş düzenlemeler var']);
    dugme('Kaydet').click();
    await bekleyene(() => baglam.kaydedilmemis.mesajlar().length === 0);
    expect(alan('Satır 2 ilk isim').value).toBe('0,9');
  });

  it('Ek-1 kaydı sırasında 401: düzenleyici açık kalır, pencere uyarır', async () => {
    vi.stubGlobal('fetch', vi.fn((yol, secenek = {}) =>
      (secenek.method ?? 'GET') === 'GET' ? yanit(kuralSetiKopya()) : yanit({ hata: 'Oturum geçersiz, yeniden giriş yapın' }, 401)));
    const { git } = await adminSayfasiAc('ek1', ek1Baslat);
    yaz(alan('Satır 1 ilk isim'), '0,9');
    dugme('Kaydet').click();
    const pencere = await bekleyene(acikPencere);
    expect(pencere.textContent).toContain('Oturum süresi doldu, yeniden giriş yapın');
    expect(pencere.textContent).toContain('Ek-1 tablosunda kaydedilmemiş düzenlemeler var');
    expect(alan('Satır 1 ilk isim').value).toBe('0,9');
    expect(sessionStorage.getItem(ANAHTAR)).toBe('tok');
    dugme('Girişe git', pencere).click();
    expect(git).toHaveBeenCalledWith('/admin/giris.html?sonra=%2Fadmin%2Fek1.html&oturum=doldu');
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });
});

describe('Tavanlar sayfası', () => {
  it('sayısal parametreyi PATCH eder', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const girdi = alan('Tavan 9 oran');
    const kaydet = dugme('Kaydet', girdi.form);
    expect(kaydet.disabled).toBe(true);
    yaz(girdi, '0,25');
    expect(kaydet.disabled).toBe(false);
    kaydet.click();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0]).toMatchObject({ yol: '/api/admin/tavanlar/9', method: 'PATCH', govde: { parametreler: { oran: 0.25 } } });
    await bekleyene(() => kaydet.disabled);
    expect(alan('Tavan 9 oran').value).toBe('0,25');
  });

  it('400 gerekçesini alan yollarıyla gösterir ve alanı eski değere döndürür', async () => {
    kuralSetiSunucusu({ hata: { govde: { hata: 'Bu alan panelden değiştirilemez', ayrinti: ['oran'] } } });
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const girdi = alan('Tavan 9 oran');
    yaz(girdi, '0,3');
    girdi.form.requestSubmit();
    await bekleyene(() => metinBul('Bu alan panelden değiştirilemez: oran').length === 1);
    expect(alan('Tavan 9 oran').value).toBe('0,2');
  });

  it('tam sayı olması gereken alana ondalık girilirse istek atmaz', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const girdi = alan('Tavan 1 maxAdet');
    yaz(girdi, '1,5');
    girdi.form.requestSubmit();
    expect(metinBul('Bu alan tam sayı olmalıdır: maxAdet')).toHaveLength(1);
    yaz(girdi, 'abc');
    girdi.form.requestSubmit();
    expect(metinBul('Geçerli bir sayı girin: maxAdet')).toHaveLength(1);
    expect(yazmalar).toHaveLength(0);
  });

  it('salt okunur yapraklar metin olarak görünür; kart açıklama ve kapsam gösterir', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const kart = document.querySelector('section[aria-label="Tavan 1"]');
    expect(kart.querySelector('h2').textContent).toBe('GRUP_ADET');
    expect(kart.textContent).toContain('grupAlani: toplanti');
    expect(kart.textContent).toContain('Kapsam: {"kategoriler":["B","E"]}');
    expect(alanVarMi('Tavan 1 grupAlani')).toBe(false);
  });

  it('arka plan yenilemesi başarısız olursa düzenleyici ve girilen değer korunur; hata kapatılabilir', async () => {
    let get = 0;
    vi.stubGlobal('fetch', vi.fn(() => (++get === 1 ? yanit(kuralSetiKopya()) : yanit({ hata: 'Sunucu hatası' }, 500))));
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const girdi = alan('Tavan 9 oran');
    yaz(girdi, '0,4');
    document.dispatchEvent(new Event('visibilitychange'));
    await bekleyene(() => metinBul('Sunucu hatası').length === 1);
    expect(alan('Tavan 9 oran')).toBe(girdi);
    expect(girdi.value).toBe('0,4');
    dugme('Kapat').click();
    expect(metinBul('Sunucu hatası')).toHaveLength(0);
    expect(alan('Tavan 9 oran').value).toBe('0,4');
  });

  it('arka plan yenilemesi yeni değer getirirse dokunulmamış alanlar güncellenir, düzenlenen korunur', async () => {
    const ilk = kuralSetiKopya();
    const ikinci = kuralSetiKopya();
    ikinci.tavanlar.find((t) => t.id === 9).parametreler.oran = 0.3;
    ikinci.tavanlar.find((t) => t.id === 7).parametreler.ustSinir = 25;
    let get = 0;
    vi.stubGlobal('fetch', vi.fn(() => yanit(++get === 1 ? ilk : ikinci)));
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    yaz(alan('Tavan 7 ustSinir'), '22');
    window.dispatchEvent(new Event('focus'));
    await bekleyene(() => alan('Tavan 9 oran').value === '0,3');
    expect(alan('Tavan 7 ustSinir').value).toBe('22');
  });
});

describe('Koşullar sayfası', () => {
  it('seçilen kadro ve alanın koşullarını sıra numarasına göre, alt koşullar üstün altında listeler', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('kosullar', kosullarBaslat);
    const sira = [...document.querySelectorAll('section.kosul-karti')].map((e) => e.getAttribute('aria-label'));
    expect(sira.slice(0, 8)).toEqual(['Koşul 1', 'Koşul 2', 'Koşul 3', 'Koşul 4', 'Koşul 14', 'Koşul 15', 'Koşul 16', 'Koşul 17']);
    expect(document.querySelector('section[aria-label="Koşul 2"]').dataset.derinlik).toBe('1');
    expect(alanVarMi('Koşul 33 adet')).toBe(false);
    const kadro = alan('Kadro');
    kadro.value = 'DOCENT';
    kadro.dispatchEvent(new Event('change', { bubbles: true }));
    expect(alanVarMi('Koşul 33 adet')).toBe(true);
    expect([...alan('Temel alan').options].map((o) => o.textContent)).toEqual([
      'Mühendislik', 'Mimarlık, Sosyal, Beşeri, İdari ve Sağlık Bilimleri',
    ]);
  });

  it('koşul eşiğini düzenler: yalnızca değişen yaprak PATCH edilir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('kosullar', kosullarBaslat);
    const girdi = alan('Koşul 15 esik');
    expect(girdi.value).toBe('60');
    yaz(girdi, '70');
    girdi.form.requestSubmit();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0]).toMatchObject({ yol: '/api/admin/kosullar/15', method: 'PATCH', govde: { parametreler: { esik: 70 } } });
    await bekleyene(() => alan('Koşul 15 esik').value === '70');
  });

  it('iç içe sayısal yapraklar nokta yoluyla düzenlenir', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    await adminSayfasiAc('kosullar', kosullarBaslat);
    const kadro = alan('Kadro');
    kadro.value = 'DOCENT';
    kadro.dispatchEvent(new Event('change', { bubbles: true }));
    const girdi = alan('Koşul 36 altEsik.esik');
    yaz(girdi, '40');
    girdi.form.requestSubmit();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0].govde).toEqual({ parametreler: { altEsik: { esik: 40 } } });
  });

  it('kodlar, kod listeleri ve metin alanları düzenlenemez, salt okunur görünür', async () => {
    kuralSetiSunucusu();
    await adminSayfasiAc('kosullar', kosullarBaslat);
    expect(alanVarMi(/kodlar/)).toBe(false);
    expect(metinBul('kodlar: A-1a, A-1b, A-2a, A-2b, A-3a').length).toBeGreaterThan(0);
    expect(alanVarMi(/beyanKodu|tip$/)).toBe(false);
    expect(metinBul('beyanKodu: SANAYI_ISBIRLIGI').length).toBeGreaterThan(0);
    expect(metinBul('beklenen.esit: evet').length).toBeGreaterThan(0);
  });

  it('mesaj şablonunu kaydeder; değişmeden düğme kapalıdır', async () => {
    const { yazmalar } = kuralSetiSunucusu();
    const { baglam } = await adminSayfasiAc('kosullar', kosullarBaslat);
    const kaydet = dugme('Koşul 15 şablonu kaydet');
    expect(kaydet.disabled).toBe(true);
    const girdi = alan('Koşul 15 mesaj şablonu');
    expect(girdi.getAttribute('maxlength')).toBe('255');
    yaz(girdi, 'Yeni mesaj');
    expect(baglam.kaydedilmemis.mesajlar()).toEqual(['Koşul 15 mesaj şablonu: kaydedilmemiş düzenleme var']);
    kaydet.click();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0].govde).toEqual({ mesajSablonu: 'Yeni mesaj' });
    await bekleyene(() => baglam.kaydedilmemis.mesajlar().length === 0);
    expect(alan('Koşul 15 mesaj şablonu').value).toBe('Yeni mesaj');
  });

  it('şablon kaydı reddedilirse gerekçe kartta görünür', async () => {
    kuralSetiSunucusu({ hata: { govde: { hata: 'Şablon çok uzun' } } });
    await adminSayfasiAc('kosullar', kosullarBaslat);
    yaz(alan('Koşul 15 mesaj şablonu'), 'x');
    dugme('Koşul 15 şablonu kaydet').click();
    await bekleyene(() => metinBul('Şablon çok uzun').length === 1);
    const kart = document.querySelector('section[aria-label="Koşul 15"]');
    expect(kart.textContent).toContain('Şablon çok uzun');
  });
});
