// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { baslat } from '../../frontend/js/sayfalar/baslangic.js';
import {
  acikPencere, bekle, bekleyene, dosyaSec, dugme, dugmeVarMi, erisilebilirAciklama, erisilebilirAd, kayitOku, kayitYaz,
  metinBul, sayfaYukle, yanit,
} from './yardimcilar/ortam.js';

const kuralSetiJson = {
  id: 1,
  ad: 'KTÜN Akademik Atama-Yükseltme Ölçütleri',
  versiyon: 'v1',
  yururlukTarihi: '2027-04-01',
  guncellenmeTarihi: '2026-11-25T14:32:00.000Z',
  kategoriler: [],
  faaliyetTurleri: [],
  yazarCarpanlari: [],
  tavanlar: [],
  kosullar: [],
  baslicaEserKurallari: [],
};

/** Başlangıç sayfasını yükler; `git` sahte gezinme fonksiyonudur. */
async function ac(fetchSahte = vi.fn(() => yanit(kuralSetiJson))) {
  vi.stubGlobal('fetch', fetchSahte);
  sayfaYukle('index');
  const git = vi.fn();
  const sayfa = baslat({ depoSecenekleri: { tekrar: 0 }, git });
  await sayfa.hazir;
  return { ...sayfa, git, fetchSahte };
}

const faaliyet = (id, baslik) => ({
  id, kod: 'A-1a', baslik, secenek: null, tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {},
});
const KAYIT = {
  surum: 1,
  kuralSetiGuncellenme: 'eski-damga',
  aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', docentlikTarihi: '', sonAtamaTarihi: '', beyanlar: {} },
  faaliyetler: [faaliyet('a', 'Makale'), faaliyet('b', 'Makale 2')],
};

describe('Başlangıç sayfası', () => {
  it('kural setinin adını, son güncellemeyi ve düğmeleri gösterir', async () => {
    const { fetchSahte } = await ac();
    expect(fetchSahte.mock.calls[0][0]).toBe('/api/kural-seti');
    expect(document.getElementById('kural-seti-adi').textContent).toBe(kuralSetiJson.ad);
    expect(document.getElementById('kural-seti-bilgisi').textContent).toBe(`${kuralSetiJson.ad} · Son güncelleme: 25.11.2026`);
    const h1 = document.querySelector('h1');
    expect(h1.textContent).toBe('Akademik Puan Hesaplayıcı');
    expect(dugmeVarMi('Hesaplamaya başla')).toBe(true);
    expect(dugmeVarMi('Kayıtlı hesabı yükle (JSON)')).toBe(true);
    const yonetim = [...document.querySelectorAll('a')].find((a) => a.textContent === 'Yönetim');
    expect(yonetim.getAttribute('href')).toBe('/admin/');
    expect(document.querySelectorAll('.adim-karti')).toHaveLength(4);
    expect(metinBul(/Verileriniz bu tarayıcıdan çıkmaz/).length).toBeGreaterThan(0);
    expect(document.getElementById('yukleniyor').hidden).toBe(true);
  });

  it('istek reddedilince hata ve "Tekrar dene" gösterir; düğme yeniden istek atar', async () => {
    const fetchSahte = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockImplementation(() => yanit(kuralSetiJson));
    await ac(fetchSahte);
    const hata = document.getElementById('kural-seti-hatasi');
    expect(hata.hidden).toBe(false);
    expect(hata.textContent).toMatch(/Kural seti yüklenemedi, sunucunun çalıştığından emin olun/);
    expect(document.getElementById('sayfa-icerigi').hidden).toBe(true);
    dugme('Tekrar dene').click();
    await bekleyene(() => !document.getElementById('sayfa-icerigi').hidden);
    expect(hata.hidden).toBe(true);
    expect(fetchSahte).toHaveBeenCalledTimes(2);
  });

  it('bozuk kural seti yükü hata ve "Tekrar dene" olarak görünür', async () => {
    await ac(vi.fn(() => yanit({ ...kuralSetiJson, faaliyetTurleri: [{ kod: 'X', ad: 'x', kategori: 'A', puanlamaYontemi: 'YOK_BOYLE' }] })));
    expect(document.getElementById('kural-seti-hatasi').hidden).toBe(false);
    expect(dugmeVarMi('Tekrar dene')).toBe(true);
  });
});

describe('Kayıtlı hesap', () => {
  it('kayıtlı hesap yokken "Kaldığın yerden devam et" görünmez; "Hesaplamaya başla" ana düğmedir', async () => {
    await ac();
    expect(dugmeVarMi('Kaldığın yerden devam et')).toBe(false);
    expect(dugme('Hesaplamaya başla').classList.contains('dugme--ana')).toBe(true);
  });

  it('kayıtlı hesap varken "Kaldığın yerden devam et" sihirbaza bağlanır', async () => {
    kayitYaz({ ...KAYIT, faaliyetler: [] });
    await ac();
    const devam = dugme('Kaldığın yerden devam et');
    expect(devam.getAttribute('href')).toBe('/hesapla.html');
    expect(dugme('Hesaplamaya başla').classList.contains('dugme--cerceveli')).toBe(true);
  });
});

describe('Hesaplamaya başla', () => {
  it('kayıt yokken pencere açmadan sihirbaza gider ve kaydı güncel damgayla başlatır', async () => {
    const { git } = await ac();
    dugme('Hesaplamaya başla').click();
    expect(acikPencere()).toBeNull();
    expect(git).toHaveBeenCalledWith('/hesapla.html');
    expect(kayitOku()).toMatchObject({ faaliyetler: [], kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi });
  });

  it('kayıt varken onay penceresi açılır; Vazgeç hiçbir şeyi değiştirmez', async () => {
    kayitYaz(KAYIT);
    const { git } = await ac();
    dugme('Hesaplamaya başla').click();
    const pencere = acikPencere();
    expect(erisilebilirAd(pencere)).toBe('Yeni hesap başlatılsın mı?');
    expect(erisilebilirAciklama(pencere)).toBe(
      'Yeni hesap başlatılırsa bu tarayıcıdaki önceki hesap (2 faaliyet) silinir. İsterseniz önce JSON olarak indirin.',
    );
    dugme('Vazgeç', pencere).click();
    expect(acikPencere()).toBeNull();
    expect(kayitOku()).toEqual(KAYIT);
    expect(git).not.toHaveBeenCalled();
    expect(dugmeVarMi('Kaldığın yerden devam et')).toBe(true);
  });

  it('Esc (cancel) pencereyi kapatır ve odağı düğmeye geri verir', async () => {
    kayitYaz(KAYIT);
    await ac();
    const basla = dugme('Hesaplamaya başla');
    basla.focus();
    basla.click();
    const pencere = acikPencere();
    pencere.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(acikPencere()).toBeNull();
    expect(document.activeElement).toBe(basla);
  });

  it('"Önce JSON indir" indirir ve pencere açık kalır', async () => {
    kayitYaz(KAYIT);
    const olustur = vi.fn(() => 'blob:sahte');
    URL.createObjectURL = olustur;
    URL.revokeObjectURL = vi.fn();
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await ac();
    dugme('Hesaplamaya başla').click();
    dugme('Önce JSON indir').click();
    expect(olustur).toHaveBeenCalledTimes(1);
    expect(tikla).toHaveBeenCalledTimes(1);
    expect(acikPencere()).not.toBeNull();
    expect(kayitOku()).toEqual(KAYIT);
    const dosya = olustur.mock.calls[0][0];
    const metin = await new Promise((coz) => {
      const o = new FileReader();
      o.onload = () => coz(o.result);
      o.readAsText(dosya);
    });
    expect(JSON.parse(metin).kuralSetiGuncellenme).toBe(kuralSetiJson.guncellenmeTarihi);
  });

  it('"Sil ve yeni başlat" boş durum ve güncel damgayla sihirbaza gider', async () => {
    kayitYaz(KAYIT);
    const { git } = await ac();
    dugme('Hesaplamaya başla').click();
    dugme('Sil ve yeni başlat').click();
    expect(acikPencere()).toBeNull();
    expect(git).toHaveBeenCalledWith('/hesapla.html');
    const kayit = kayitOku();
    expect(kayit.faaliyetler).toEqual([]);
    expect(kayit.aday.kadro).toBeNull();
    expect(kayit.kuralSetiGuncellenme).toBe(kuralSetiJson.guncellenmeTarihi);
  });
});

describe('Kayıtlı hesabı yükle (JSON)', () => {
  const kayit = (guncellenme) =>
    JSON.stringify({ surum: 1, kuralSetiGuncellenme: guncellenme, aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' }, faaliyetler: [] });

  it('düğme dosya seçiciyi açar', async () => {
    await ac();
    const girdi = document.getElementById('json-dosyasi');
    const tikla = vi.spyOn(girdi, 'click').mockImplementation(() => {});
    dugme('Kayıtlı hesabı yükle (JSON)').click();
    expect(tikla).toHaveBeenCalledTimes(1);
  });

  it('yüklenen dosya kaydı değiştirir, sürüm farkı uyarısını sihirbaza taşır', async () => {
    const { git } = await ac();
    dosyaSec(document.getElementById('json-dosyasi'), kayit('2020-01-01T00:00:00.000Z'));
    await bekleyene(() => git.mock.calls.length > 0);
    expect(git).toHaveBeenCalledWith('/hesapla.html');
    expect(kayitOku().aday.kadro).toBe('DOCENT');
    expect(sessionStorage.getItem('akademik-puan-uyari')).toMatch(/farklı bir kural seti sürümüyle oluşturulmuş/);
  });

  it('sürüm aynıysa uyarı taşınmaz', async () => {
    const { git } = await ac();
    dosyaSec(document.getElementById('json-dosyasi'), kayit(kuralSetiJson.guncellenmeTarihi));
    await bekleyene(() => git.mock.calls.length > 0);
    expect(sessionStorage.getItem('akademik-puan-uyari')).toBeNull();
  });

  it('bozuk dosyada "Dosya okunamadı" gösterir ve sayfada kalır', async () => {
    const { git } = await ac();
    dosyaSec(document.getElementById('json-dosyasi'), '{bozuk');
    await bekleyene(() => !document.getElementById('yukleme-hatasi').hidden);
    await bekle();
    expect(document.getElementById('yukleme-hatasi').textContent).toBe('Dosya okunamadı');
    expect(document.querySelector('#yukleme-hatasi [role="alert"]')).not.toBeNull();
    expect(git).not.toHaveBeenCalled();
  });
});
