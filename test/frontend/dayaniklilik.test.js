// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Sayfa geçmişi (bfcache), çoklu sekme, bozuk kayıt ve küçük erişilebilirlik düzeltmeleri.
import { describe, expect, it, vi } from 'vitest';
import { kuralSetiDeposuOlustur } from '../../frontend/js/api.js';
import { altCubukYuksekliginiIzle } from '../../frontend/js/bilesenler/altCubuk.js';
import { jsonOku } from '../../frontend/js/jsonDosya.js';
import { ANAHTAR, durumDogrula, kayitDeposuOlustur, kayitOku } from '../../frontend/js/kayit.js';
import { baslat as baslangicBaslat } from '../../frontend/js/sayfalar/baslangic.js';
import { sonucAdimi } from '../../frontend/js/sayfalar/hesap/sonuc.js';
import { baslat as hesaplaBaslat } from '../../frontend/js/sayfalar/hesapla.js';
import { el } from '../../frontend/js/yardimcilar.js';
import {
  acikPencere, alan, bekleyene, dugme, dugmeVarMi, fetchKur, kayitYaz, kuralSeti as kuralSetiJson, ornekKayit, sayfaYukle, TAM_BEYANLAR, yanit, yaz,
} from './yardimcilar/ortam.js';

const DAMGA = kuralSetiJson.guncellenmeTarihi;
const KAYIT = {
  surum: 1,
  kuralSetiGuncellenme: DAMGA,
  aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', docentlikTarihi: '', sonAtamaTarihi: '', beyanlar: { ...TAM_BEYANLAR } },
  faaliyetler: [
    { id: 'a', kod: 'G-1', baslik: 'Birinci', secenek: null, tarih: '2022-01-01', yazarSayisi: 1, yazarSirasi: 1, miktar: 3, baslicaEser: false, ozellikler: {} },
  ],
};

const sayfaGoster = (persisted) => {
  const olay = new Event('pageshow');
  Object.defineProperty(olay, 'persisted', { value: persisted });
  window.dispatchEvent(olay);
};
const depoDegisti = (key = ANAHTAR) => window.dispatchEvent(new StorageEvent('storage', { key }));

async function baslangicAc() {
  fetchKur();
  sayfaYukle('index');
  const git = vi.fn();
  const sayfa = baslangicBaslat({ depoSecenekleri: { tekrar: 0 }, git });
  await sayfa.hazir;
  return { ...sayfa, git };
}

async function hesaplaAc() {
  fetchKur();
  sayfaYukle('hesapla');
  const sayfa = hesaplaBaslat({ depoSecenekleri: { tekrar: 0 } });
  await sayfa.hazir;
  return sayfa;
}

const ileri = () => document.getElementById('ileri');
const neden = () => document.getElementById('ileri-nedeni').textContent;

describe('Kayıt deposu tazele()', () => {
  it('localStorage değiştiyse yeniden okur ve aboneleri TAZELE ile uyarır; değişmediyse sessizdir', () => {
    const depo = kayitDeposuOlustur();
    const abone = vi.fn();
    depo.abone(abone);
    expect(depo.tazele()).toBe(false);
    expect(abone).not.toHaveBeenCalled();
    kayitYaz(KAYIT);
    expect(depo.tazele()).toBe(true);
    expect(depo.durum.faaliyetler).toHaveLength(1);
    expect(abone).toHaveBeenCalledWith(depo.durum, { tur: 'TAZELE' });
    expect(depo.tazele()).toBe(false);
    localStorage.removeItem(ANAHTAR);
    expect(depo.tazele()).toBe(true);
    expect(depo.durum.faaliyetler).toHaveLength(0);
  });
});

describe('bfcache ve çoklu sekme: başlangıç sayfası', () => {
  it('bfcache dönüşünde (persisted) kayıt yeniden okunur: "Kaldığın yerden devam et" belirir', async () => {
    await baslangicAc();
    const devam = document.getElementById('devam-et');
    expect(devam.hidden).toBe(true);
    kayitYaz(KAYIT);
    sayfaGoster(false);
    expect(devam.hidden).toBe(true);
    sayfaGoster(true);
    expect(devam.hidden).toBe(false);
  });

  it('başka sekmede kayıt değişince (storage) düğmeler güncellenir; başka anahtar yok sayılır', async () => {
    await baslangicAc();
    const devam = document.getElementById('devam-et');
    kayitYaz(KAYIT);
    depoDegisti('baska-anahtar');
    expect(devam.hidden).toBe(true);
    depoDegisti();
    expect(devam.hidden).toBe(false);
    localStorage.removeItem(ANAHTAR);
    depoDegisti(null);
    expect(devam.hidden).toBe(true);
  });

  it('"Hesaplamaya başla" kararından önce kayıt taze okunur: eski ekran kaydı sessizce silmez', async () => {
    const { git } = await baslangicAc();
    kayitYaz(KAYIT); // başka sekme kayıt oluşturdu; bu sayfa bunu henüz bilmiyor
    dugme('Hesaplamaya başla').click();
    expect(git).toHaveBeenCalled();
    const { profiller } = JSON.parse(localStorage.getItem('akademik-puan-profiller'));
    expect(profiller.map((p) => p.durum?.faaliyetler.length ?? null)).toEqual([1, null]);
  });
});

describe('bfcache ve çoklu sekme: sihirbaz', () => {
  it('bfcache dönüşünde eski sihirbaz yeni kaydı gösterir', async () => {
    await hesaplaAc();
    expect(ileri().disabled).toBe(true);
    expect(neden()).toMatch(/Kadro/);
    kayitYaz(KAYIT);
    sayfaGoster(true);
    expect(ileri().disabled).toBe(false);
    expect(neden()).toBe('');
  });

  it('başka sekmedeki değişiklik (storage) yansır ve sonraki düzenleme yeni kaydın üstüne yazar', async () => {
    await hesaplaAc();
    kayitYaz(KAYIT);
    depoDegisti();
    ileri().click();
    ileri().click();
    expect(document.querySelector('[role="combobox"]')).not.toBeNull();
    dugme('Sil: Birinci').click();
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).faaliyetler).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).aday.kadro).toBe('DOCENT');
  });
});

describe('Alan tiplerini normalleştirme', () => {
  it('bozuk alan değerleri varsayılana düşer, kayıt reddedilmez', () => {
    const d = durumDogrula({
      surum: 1,
      kuralSetiGuncellenme: 5,
      aday: { kadro: 7, temelAlan: {}, doktoraTarihi: 20150601, docentlikTarihi: null, sonAtamaTarihi: [], beyanlar: [] },
      faaliyetler: [
        {
          id: 'x', kod: 'G-1', baslik: 12, secenek: 5, tarih: {}, yazarSayisi: '3', yazarSirasi: NaN, miktar: 'on', baslicaEser: 'evet', ozellikler: [1],
        },
      ],
    });
    expect(d.kuralSetiGuncellenme).toBeNull();
    expect(d.aday).toEqual({ kadro: null, temelAlan: null, doktoraTarihi: '', docentlikTarihi: '', sonAtamaTarihi: '', beyanlar: {} });
    expect(d.faaliyetler[0]).toEqual({
      id: 'x', kod: 'G-1', baslik: '', secenek: null, tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {},
    });
  });

  it('geçerli kayıt değişmeden geçer; yapısı tanınmayan kayıt hâlâ reddedilir', () => {
    expect(durumDogrula(KAYIT)).toEqual(KAYIT);
    expect(durumDogrula({ ...KAYIT, surum: 2 })).toBeNull();
    expect(durumDogrula({ ...KAYIT, faaliyetler: [{ id: 1, kod: 'x' }] })).toBeNull();
  });

  it('localStorage ve JSON dosyası aynı normalleştirmeyi kullanır; bozuk kayıt sayfayı patlatmaz', async () => {
    localStorage.setItem(
      ANAHTAR,
      JSON.stringify({ ...KAYIT, faaliyetler: [{ id: 'x', kod: 'G-1', miktar: 'on', ozellikler: 5 }] }),
    );
    expect(kayitOku().faaliyetler[0].miktar).toBe(1);
    const dosya = new Blob([JSON.stringify({ ...KAYIT, faaliyetler: [{ id: 'x', kod: 'G-1', baslik: 3 }] })]);
    expect((await jsonOku(dosya)).faaliyetler[0].baslik).toBe('');
    await hesaplaAc();
    ileri().click();
    ileri().click();
    expect(document.querySelector('[role="combobox"]')).not.toBeNull();
  });
});

describe('Çizim hatasında sıfırlama seçeneği', () => {
  it('render istisna atarsa "Kayıt okunamadı" ile sıfırlama sunulur; sıfırlayınca sayfa açılır', async () => {
    const gercek = Element.prototype.setAttribute;
    let patla = false;
    vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function ayarla(ad, deger) {
      if (patla && ad === 'aria-describedby' && this.id === 'ileri') throw new Error('çizim hatası');
      return gercek.call(this, ad, deger);
    });
    await hesaplaAc();
    patla = true;
    localStorage.setItem(ANAHTAR, JSON.stringify({ ...KAYIT, aday: { ...KAYIT.aday, kadro: null } }));
    sayfaGoster(true);
    expect(document.getElementById('adim-icerigi').textContent).toContain('Kayıt okunamadı, sıfırlamak ister misiniz?');
    patla = false;
    dugme('Kaydı sıfırla').click();
    expect(document.getElementById('adim-icerigi').textContent).not.toContain('Kayıt okunamadı');
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).faaliyetler).toEqual([]);
    expect(document.querySelector('#adim-icerigi button')).not.toBeNull();
  });
});

describe('Sonuç adımı gereksiz yeniden kurulmaz', () => {
  const rapor = { faaliyetler: [], kosulSonuclari: [], tumuSaglandi: true, genelToplam: 0, uyarilar: [] };
  const baglam = (ek = {}) => ({ veri: kuralSetiJson, durum: { aday: KAYIT.aday, faaliyetler: [] }, rapor, hata: null, jsonIndir: vi.fn(), ...ek });

  it('aynı veri ve rapor içeriğiyle güncellemede DOM korunur; değişince yeniden kurulur', () => {
    const b = baglam();
    const gorunum = sonucAdimi(b);
    document.body.append(gorunum.kok);
    const ilk = gorunum.kok.firstChild;
    // Sürüm uyarısı kapatılınca damga değişir: rapor nesnesi yenilenir ama içeriği, aday ve faaliyetler aynıdır.
    gorunum.guncelle({ ...b, rapor: { ...rapor }, durum: { ...b.durum } });
    expect(gorunum.kok.firstChild).toBe(ilk);
    gorunum.guncelle({ ...b, rapor: { ...rapor, genelToplam: 5 } });
    expect(gorunum.kok.firstChild).not.toBe(ilk);
    const ikinci = gorunum.kok.firstChild;
    gorunum.guncelle({ ...b, rapor: { ...rapor, genelToplam: 5 }, durum: { aday: b.durum.aday, faaliyetler: [{ id: 'q', kod: 'G-1' }] } });
    expect(gorunum.kok.firstChild).not.toBe(ikinci);
  });

  it('sihirbazda sürüm uyarısı kapatılınca açılan koşul ayrıntıları kapanmaz', async () => {
    kayitYaz({ ...ornekKayit('01-docent-muhendislik-tam'), kuralSetiGuncellenme: '2020-01-01T00:00:00.000Z' });
    await hesaplaAc();
    ileri().click();
    ileri().click();
    ileri().click();
    const ayrinti = document.querySelector('#adim-icerigi button[aria-expanded]');
    expect(ayrinti).toBeTruthy();
    ayrinti.click();
    expect(ayrinti.getAttribute('aria-expanded')).toBe('true');
    dugme('Kapat', document.getElementById('surum-uyarisi')).click();
    expect(document.getElementById('surum-uyarisi').hidden).toBe(true);
    expect(ayrinti.isConnected).toBe(true);
    expect(ayrinti.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('Silme ve geri al sonrası odak', () => {
  it('silince odak eklenen faaliyetler başlığına gider; geri alınca geri gelen satırın Düzenle düğmesine', async () => {
    kayitYaz({ ...KAYIT, faaliyetler: [{ ...KAYIT.faaliyetler[0] }, { ...KAYIT.faaliyetler[0], id: 'b', baslik: 'İkinci' }] });
    await hesaplaAc();
    ileri().click();
    ileri().click();
    dugme('Sil: Birinci').click();
    expect(document.activeElement).toBe(document.getElementById('eklenenler-baslik'));
    dugme('Geri al').click();
    expect(document.activeElement).toBe(dugme('Düzenle: Birinci'));
  });
});

describe('Puan önizlemesi canlı bölgesi', () => {
  it('önizleme metni değişmediyse canlı bölgeye dokunulmaz', async () => {
    kayitYaz(KAYIT);
    await hesaplaAc();
    ileri().click();
    ileri().click();
    if (!dugmeVarMi(/^A-1a\b/)) dugme(/^A —/).click();
    dugme(/^A-1a\b/).click();
    const kap = acikPencere().querySelector('[aria-live="polite"]');
    yaz(alan('Başlık'), 'Ilk');
    yaz(alan('Seçenek'), 'Q1');
    const onizleme = kap.firstChild;
    expect(onizleme).not.toBeNull();
    yaz(alan('Başlık'), 'Başka başlık');
    expect(kap.firstChild).toBe(onizleme);
    yaz(alan('Seçenek'), 'yuzde10');
    expect(kap.firstChild).not.toBe(onizleme);
  });
});

describe('Kural seti ilk yükleme hatası sonrası yeniden deneme', () => {
  it('sekme görünür olunca ya da odak gelince bir kez yeniden dener', async () => {
    const sahte = vi.fn().mockRejectedValueOnce(new TypeError('x')).mockRejectedValueOnce(new TypeError('x')).mockImplementation(() => yanit(kuralSetiJson));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    depo.dinle();
    await depo.yukle();
    expect(depo.durum.hata).not.toBeNull();
    expect(sahte).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('focus'));
    await bekleyene(() => sahte.mock.calls.length === 2);
    await depo.tazeleGerekirse();
    expect(depo.durum.hata).not.toBeNull();
    // Yeniden deneme de başarısız oldu; bir daha denenmez.
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    await depo.tazeleGerekirse();
    expect(sahte).toHaveBeenCalledTimes(2);
  });

  it('yeniden deneme başarılı olursa veri gelir', async () => {
    const sahte = vi.fn().mockRejectedValueOnce(new TypeError('x')).mockImplementation(() => yanit(kuralSetiJson));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    await depo.yukle();
    await depo.tazeleGerekirse();
    expect(depo.durum.veri).not.toBeNull();
    expect(depo.durum.hata).toBeNull();
  });
});

describe('Alt çubuk yüksekliği', () => {
  it('ölçülen yükseklik CSS değişkenine CSSOM ile yazılır ve boyut değişince güncellenir', () => {
    let geriCagri;
    const gozlenen = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(f) {
          geriCagri = f;
        }

        observe(o) {
          gozlenen.push(o);
        }

        disconnect() {}
      },
    );
    const cubuk = el('div', { sinif: 'alt-cubuk' });
    document.body.append(cubuk);
    let yukseklik = 72;
    cubuk.getBoundingClientRect = () => ({ height: yukseklik });
    const birak = altCubukYuksekliginiIzle(cubuk);
    const oku = () => document.documentElement.style.getPropertyValue('--alt-cubuk-yukseklik');
    expect(gozlenen).toEqual([cubuk]);
    expect(oku()).toBe('72px');
    yukseklik = 104.2; // metin sarıldı
    geriCagri();
    expect(oku()).toBe('105px');
    yukseklik = 0; // gizlendi: değer korunur
    geriCagri();
    expect(oku()).toBe('105px');
    birak();
    expect(oku()).toBe('');
  });

  it('ResizeObserver yoksa ya da çubuk yoksa sessizce vazgeçer', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    expect(() => altCubukYuksekliginiIzle(document.body)()).not.toThrow();
    expect(() => altCubukYuksekliginiIzle(null)()).not.toThrow();
  });
});

describe('el() olay özniteliği', () => {
  it('küçük harfli onxxx anahtarı hata fırlatır; onClick dinleyici olarak çalışır', () => {
    expect(() => el('button', { onclick: 'x()' })).toThrow(/Olay özniteliği/);
    expect(() => el('button', { onerror: () => {} })).toThrow();
    const f = vi.fn();
    el('button', { onClick: f }).click();
    expect(f).toHaveBeenCalledOnce();
  });
});
