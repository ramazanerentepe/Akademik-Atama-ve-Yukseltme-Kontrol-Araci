// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { readFileSync } from 'node:fs';
import { URL as NodeURL, fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baslat as girisBaslat, donusAdresi } from '../../frontend/js/admin/giris.js';
import { baslat as tavanlarBaslat } from '../../frontend/js/admin/tavanlar.js';
import {
  adminIstek, adminOnbellek, oturumuKapat, tokenGuncelle, tokenOku,
} from '../../frontend/js/admin/oturum.js';
import { acikPencere, alan, bekle, bekleyene, dugme, kuralSetiKopya, metinBul, sayfaYukle, yanit, yaz } from './yardimcilar/ortam.js';
import { ANAHTAR, adminOrtaminiSifirla, adminSayfasiAc, kuralSetiSunucusu } from './yardimcilar/admin.js';

beforeEach(adminOrtaminiSifirla);

/** Giriş sayfasını verilen adresle açar. */
function girisAc(adres = '/admin/giris.html') {
  window.history.replaceState(null, '', adres);
  sayfaYukle('admin/giris');
  const git = vi.fn();
  girisBaslat({ git });
  return git;
}

async function girisDoldur(eposta, sifre) {
  yaz(alan('E-posta'), eposta);
  yaz(alan('Şifre'), sifre);
  document.getElementById('giris-formu').requestSubmit();
  await bekle(0);
  await bekle(0);
}

describe('Admin girişi', () => {
  it('form POST yöntemlidir ve düğme dinleyici bağlanana kadar devre dışıdır (JS yüklenmeden şifre adrese düşmez)', () => {
    window.history.replaceState(null, '', '/admin/giris.html');
    sayfaYukle('admin/giris');
    const form = document.getElementById('giris-formu');
    expect(form.getAttribute('method')).toBe('post');
    expect(form.hasAttribute('action')).toBe(false);
    expect(dugme('Giriş yap').disabled).toBe(true);
    girisBaslat({ git: vi.fn() });
    expect(dugme('Giriş yap').disabled).toBe(false);
  });

  it('doğru girişte token saklanır ve /admin/ açılır; token sayfada görünmez', async () => {
    const fetchSahte = vi.fn(() => yanit({ token: 'gizli-token' }));
    vi.stubGlobal('fetch', fetchSahte);
    const git = girisAc();
    expect(document.querySelector('h1').textContent).toBe('Yönetim girişi');
    expect(alan('E-posta')).toHaveProperty('autocomplete', 'username');
    expect(alan('Şifre').getAttribute('autocomplete')).toBe('current-password');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');

    expect(git).toHaveBeenCalledWith('/admin/');
    expect(sessionStorage.getItem(ANAHTAR)).toBe('gizli-token');
    const [yol, secenek] = fetchSahte.mock.calls[0];
    expect(yol).toBe('/api/admin/giris');
    expect(secenek.method).toBe('POST');
    expect(JSON.parse(secenek.body)).toEqual({ eposta: 'admin@ktun.edu.tr', sifre: 'sifre123' });
    expect(document.body.textContent).not.toContain('gizli-token');
  });

  it('yanlış girişte hata iletisi gösterir, token saklamaz ve düğme yeniden etkinleşir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ hata: 'E-posta veya şifre hatalı' }, 401)));
    const git = girisAc();
    await girisDoldur('admin@ktun.edu.tr', 'yanlis');
    const ileti = document.querySelector('#giris-iletisi [role="alert"]');
    expect(ileti.textContent).toBe('E-posta veya şifre hatalı');
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    expect(git).not.toHaveBeenCalled();
    expect(dugme('Giriş yap').disabled).toBe(false);
  });

  it('401 dışındaki hatalarda sunucu iletisini gösterir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ hata: 'Çok fazla deneme, biraz sonra tekrar deneyin' }, 429)));
    girisAc();
    await girisDoldur('admin@ktun.edu.tr', 'x');
    expect(metinBul('Çok fazla deneme, biraz sonra tekrar deneyin')).toHaveLength(1);
  });

  it('token içermeyen 200 yanıtı formda Geçersiz yanıt hatası gösterir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({})));
    const git = girisAc();
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(metinBul('Geçersiz yanıt')).toHaveLength(1);
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    expect(git).not.toHaveBeenCalled();
  });

  it('gönderim sürerken ikinci gönderim istek atmaz', async () => {
    let bitir;
    const fetchSahte = vi.fn(() => new Promise((coz) => { bitir = () => coz(new Response('{"token":"t"}', { status: 200 })); }));
    vi.stubGlobal('fetch', fetchSahte);
    girisAc();
    yaz(alan('E-posta'), 'a@b.co');
    yaz(alan('Şifre'), 'x');
    const form = document.getElementById('giris-formu');
    form.requestSubmit();
    expect(dugme('Giriş yap').disabled).toBe(true);
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    bitir();
    await bekle(0);
    expect(fetchSahte).toHaveBeenCalledTimes(1);
  });

  it('?sonra ile gelinen yönetim sayfasına döner', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ token: 't' })));
    const git = girisAc('/admin/giris.html?sonra=%2Fadmin%2Ftavanlar.html');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(git).toHaveBeenCalledWith('/admin/tavanlar.html');
  });

  it('oturum süresi dolduysa bilgi iletisi gösterir', () => {
    vi.stubGlobal('fetch', vi.fn());
    girisAc('/admin/giris.html?sonra=%2Fadmin%2Fek1.html&oturum=doldu');
    const ileti = document.querySelector('#giris-iletisi [role="status"]');
    expect(ileti.textContent).toBe('Oturum süresi doldu, yeniden giriş yapın');
  });

  it('token varken giriş sayfası doğrudan dönüş adresine gider', () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    const git = girisAc('/admin/giris.html?sonra=%2Fadmin%2Fek1.html');
    expect(git).toHaveBeenCalledWith('/admin/ek1.html');
  });
});

describe('?sonra güvenliği', () => {
  it('yalnızca aynı kökendeki yönetim sayfalarına döner', () => {
    expect(donusAdresi('/admin/ek1.html')).toBe('/admin/ek1.html');
    expect(donusAdresi('/admin/')).toBe('/admin/');
    expect(donusAdresi('/admin/kosullar.html?x=1#y')).toBe('/admin/kosullar.html?x=1#y');
    for (const kotu of [
      null, '', 'https://kotu.example/admin/', '//kotu.example/admin/', '/\\kotu.example', '\\\\kotu', 'javascript:alert(1)',
      '/admin/giris.html', '/', '/hesapla.html', '/admin/../hesapla.html', 'admin/ek1.html', '/admin\\..\\x',
    ]) {
      expect(donusAdresi(kotu), String(kotu)).toBe('/admin/');
    }
  });

  it('dış adrese yönlendirme istenirse /admin/ açılır', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ token: 't' })));
    const git = girisAc('/admin/giris.html?sonra=https%3A%2F%2Fkotu.example%2Fadmin%2F');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(git).toHaveBeenCalledWith('/admin/');
  });
});

describe('Token saklama', () => {
  it('sessionStorage yazılamazsa eski kayıt yeni tokenın önüne geçmez', () => {
    sessionStorage.setItem(ANAHTAR, 'eski');
    expect(tokenOku()).toBe('eski');
    const yazma = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    tokenGuncelle('yeni');
    expect(tokenOku()).toBe('yeni');
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    yazma.mockRestore();
    oturumuKapat();
    expect(tokenOku()).toBe('');
  });

  it('sessionStorage hiç kullanılamazsa giriş açıklayıcı hata verir (sayfalar arası oturum sürdürülemez)', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim yok');
    });
    vi.stubGlobal('fetch', vi.fn(() => yanit({ token: 'bellek-token' })));
    const git = girisAc();
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(git).not.toHaveBeenCalled();
    expect(metinBul(/sessionStorage/)).toHaveLength(1);
    expect(tokenOku()).toBe('');
  });

  it('girişte önceki yönetim önbelleği temizlenir', async () => {
    adminOnbellek.yaz('admin-ben', { id: 9 });
    vi.stubGlobal('fetch', vi.fn(() => yanit({ token: 't' })));
    girisAc();
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(adminOnbellek.varMi('admin-ben')).toBe(false);
  });
});

describe('Koruma ve yönetim düzeni', () => {
  it('token yokken korumalı sayfa giriş sayfasına (sonra = bu sayfa) yönlenir ve istek atmaz', async () => {
    const fetchSahte = vi.fn();
    vi.stubGlobal('fetch', fetchSahte);
    const { git } = await adminSayfasiAc('tavanlar', tavanlarBaslat);
    expect(git).toHaveBeenCalledWith('/admin/giris.html?sonra=%2Fadmin%2Ftavanlar.html');
    expect(fetchSahte).not.toHaveBeenCalled();
  });

  it('token yokken sayfa görünür yapılmaz; token varken data-oturum işareti eklenir', async () => {
    vi.stubGlobal('fetch', vi.fn());
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    expect(document.documentElement.hasAttribute('data-oturum')).toBe(false);

    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    expect(document.documentElement.hasAttribute('data-oturum')).toBe(true);

    dugme('Çıkış').click();
    expect(document.documentElement.hasAttribute('data-oturum')).toBe(false);
  });

  it('korumalı sayfalar oturum doğrulanana kadar gövdeyi gizler (içerik bir an görünmez)', () => {
    const kok = fileURLToPath(new NodeURL('../../', import.meta.url));
    const css = readFileSync(`${kok}frontend/css/sayfalar/admin.css`, 'utf8');
    expect(css).toMatch(/html\[data-korumali\]:not\(\[data-oturum\]\)\s+body\s*\{\s*visibility:\s*hidden/);
    for (const ad of ['index', 'ek1', 'tavanlar', 'kosullar', 'adminler', 'hesabim']) {
      const html = readFileSync(`${kok}frontend/admin/${ad}.html`, 'utf8');
      expect(html, ad).toMatch(/<html lang="tr" data-korumali>/);
      expect(html, ad).toMatch(/sayfalar\/admin\.css/);
    }
    expect(readFileSync(`${kok}frontend/admin/giris.html`, 'utf8')).not.toMatch(/data-korumali/);
  });

  it('menüde bölümler, Siteye dön ve Çıkış bulunur; etkin sayfa aria-current taşır', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const menu = document.querySelector('nav[aria-label="Yönetim menüsü"]');
    const baglar = [...menu.querySelectorAll('a')].map((a) => [a.textContent.trim(), a.getAttribute('href'), a.getAttribute('aria-current')]);
    expect(baglar).toEqual([
      ['Puanlar', '/admin/', null],
      ['Ek-1', '/admin/ek1.html', null],
      ['Tavanlar', '/admin/tavanlar.html', 'page'],
      ['Koşullar', '/admin/kosullar.html', null],
      ['Adminler', '/admin/adminler.html', null],
      ['Hesabım', '/admin/hesabim.html', null],
      ['Siteye dön', '/', null],
    ]);
    expect(dugme('Çıkış')).toBeTruthy();
  });

  it('dar ekran menü düğmesi menüyü açar, Esc kapatıp odağı düğmeye verir', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const menuDugmesi = dugme('Menüyü aç');
    expect(menuDugmesi.getAttribute('aria-expanded')).toBe('false');
    expect(menuDugmesi.getAttribute('aria-controls')).toBe('yonetim-menusu');
    menuDugmesi.click();
    expect(menuDugmesi.getAttribute('aria-expanded')).toBe('true');
    expect(menuDugmesi.getAttribute('aria-label')).toBe('Menüyü kapat');
    expect(document.querySelector('.admin-govde').classList.contains('admin-govde--menu-acik')).toBe(true);
    expect(document.activeElement.textContent.trim()).toBe('Puanlar');
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(menuDugmesi.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuDugmesi);
  });

  it('Çıkış oturumu ve önbelleği siler, sayfa içeriğini temizler ve girişe gider', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    const { git } = await adminSayfasiAc('tavanlar', tavanlarBaslat);
    expect(adminOnbellek.varMi('admin-kural-seti')).toBe(true);
    dugme('Çıkış').click();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    expect(adminOnbellek.boyut).toBe(0);
    expect(document.getElementById('ana-icerik').children).toHaveLength(0);
    expect(git).toHaveBeenCalledWith('/admin/giris.html');
  });

  it('geri tuşuyla önbellekten dönülen sayfa token yoksa girişe gider', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    const { git } = await adminSayfasiAc('tavanlar', tavanlarBaslat);
    sessionStorage.removeItem(ANAHTAR);
    const olay = new Event('pageshow');
    Object.defineProperty(olay, 'persisted', { value: true });
    window.dispatchEvent(olay);
    expect(git).toHaveBeenCalledWith('/admin/giris.html?sonra=%2Fadmin%2Ftavanlar.html');
    expect(document.getElementById('ana-icerik').children).toHaveLength(0);
  });
});

describe('401 yanıtı', () => {
  it('pencere açılır, token onaya kadar silinmez; "Girişe git" oturumu siler ve iletiyle girişe gider', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    const { fetchSahte } = kuralSetiSunucusu({ hata: { govde: { hata: 'Oturum geçersiz, yeniden giriş yapın' }, durum: 401 } });
    const { git } = await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const girdi = alan('Tavan 9 oran');
    yaz(girdi, '0,4');
    girdi.form.requestSubmit();
    const pencere = await bekleyene(acikPencere);
    expect(pencere.querySelector('h2').textContent).toBe('Oturum süresi doldu, yeniden giriş yapın');
    expect(pencere.textContent).toContain('kaybolacak');
    expect(sessionStorage.getItem(ANAHTAR)).toBe('eski-token');
    // Esc pencereyi kapatmaz.
    pencere.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(acikPencere()).toBe(pencere);
    expect(fetchSahte.mock.calls.at(-1)[1].headers.Authorization).toBe('Bearer eski-token');

    dugme('Girişe git', pencere).click();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    expect(git).toHaveBeenCalledWith('/admin/giris.html?sonra=%2Fadmin%2Ftavanlar.html&oturum=doldu');
    expect(adminOnbellek.boyut).toBe(0);
    expect(document.getElementById('ana-icerik').children).toHaveLength(0);
  });

  it('düzenleme sırasında 401: düzenleyici ve girilen değer kalır, pencere kaydedilmemiş düzenlemeyi listeler', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    yaz(alan('Tavan 9 oran'), '0,4');
    vi.stubGlobal('fetch', vi.fn(() => yanit({ hata: 'Oturum geçersiz, yeniden giriş yapın' }, 401)));
    // Başka bir istek (ör. arka plan yenilemesi) 401 alır.
    await adminIstek('/api/admin/kural-seti').catch(() => {});
    const pencere = await bekleyene(acikPencere);
    expect(pencere.textContent).toContain('Tavan 9: kaydedilmemiş düzenlemeler var');
    expect(alan('Tavan 9 oran').value).toBe('0,4');
  });

  it('düzenleme yokken pencere düzenleme kaybından söz etmez', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    vi.stubGlobal('fetch', vi.fn(() => yanit({ hata: 'x' }, 401)));
    await adminIstek('/api/admin/kural-seti').catch(() => {});
    const pencere = await bekleyene(acikPencere);
    expect(pencere.querySelector('ul').hidden).toBe(true);
    expect(pencere.textContent).not.toContain('kaydedilmemiş düzenlemeler var');
  });

  it('eski token için gelen geç 401 yeni oturumu kapatmaz', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    let bitir;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((coz) => { bitir = () => coz(new Response('{"hata":"x"}', { status: 401 })); })));
    const istek = adminIstek('/api/admin/kural-seti').catch(() => {});
    sessionStorage.setItem(ANAHTAR, 'yeni');
    bitir();
    await istek;
    await bekle(10);
    expect(sessionStorage.getItem(ANAHTAR)).toBe('yeni');
    expect(acikPencere()).toBeNull();
  });
});

describe('Kaydedilmemiş değişiklik uyarısı', () => {
  async function duzenlenmisSayfa() {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    const sayfa = await adminSayfasiAc('tavanlar', tavanlarBaslat);
    yaz(alan('Tavan 9 oran'), '0,4');
    return sayfa;
  }

  it('sayfadan ayrılırken beforeunload uyarısı verir; değişiklik yoksa vermez', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const bos = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(bos);
    expect(bos.defaultPrevented).toBe(false);
    yaz(alan('Tavan 9 oran'), '0,4');
    const olay = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(olay);
    expect(olay.defaultPrevented).toBe(true);
  });

  it('menü bağlantısı onay ister: "Sayfada kal" kalır, "Değişiklikleri at" gider', async () => {
    const { git } = await duzenlenmisSayfa();
    const bag = [...document.querySelectorAll('nav a')].find((a) => a.textContent.trim() === 'Ek-1');
    const tik = new MouseEvent('click', { bubbles: true, cancelable: true });
    bag.dispatchEvent(tik);
    expect(tik.defaultPrevented).toBe(true);
    let pencere = acikPencere();
    expect(pencere.querySelector('h2').textContent).toBe('Kaydedilmemiş değişiklikler var');
    expect(pencere.textContent).toContain('Tavan 9: kaydedilmemiş düzenlemeler var');
    dugme('Sayfada kal', pencere).click();
    expect(acikPencere()).toBeNull();
    expect(git).not.toHaveBeenCalled();
    expect(alan('Tavan 9 oran').value).toBe('0,4');

    bag.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    pencere = acikPencere();
    dugme('Değişiklikleri at', pencere).click();
    expect(git).toHaveBeenCalledWith('/admin/ek1.html');
    // Onaylanan ayrılışta tarayıcı uyarısı ikinci kez çıkmaz.
    const olay = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(olay);
    expect(olay.defaultPrevented).toBe(false);
  });

  it('değişiklik yokken menü bağlantısı engellenmez', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    kuralSetiSunucusu();
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    const bag = [...document.querySelectorAll('nav a')].find((a) => a.textContent.trim() === 'Ek-1');
    let engellendi;
    // Menünün dinleyicisinden sonra çalışır: kararı kaydeder, jsdom'un gezinmeye çalışmasını önler.
    document.addEventListener('click', (olay) => {
      engellendi = olay.defaultPrevented;
      olay.preventDefault();
    }, { once: true });
    bag.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(engellendi).toBe(false);
    expect(acikPencere()).toBeNull();
  });

  it('Çıkış de onay ister', async () => {
    const { git } = await duzenlenmisSayfa();
    dugme('Çıkış').click();
    expect(sessionStorage.getItem(ANAHTAR)).toBe('tok');
    dugme('Değişiklikleri at', acikPencere()).click();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    expect(git).toHaveBeenCalledWith('/admin/giris.html');
  });
});

describe('Veri yükleme', () => {
  it('kural seti yüklenemezse hata ve Yeniden dene gösterir', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    const fetchSahte = vi.fn()
      .mockImplementationOnce(() => yanit({ hata: 'Sunucu hatası' }, 500))
      .mockImplementation(() => yanit(kuralSetiKopya()));
    vi.stubGlobal('fetch', fetchSahte);
    await adminSayfasiAc('tavanlar', tavanlarBaslat);
    expect(metinBul('Sunucu hatası')).toHaveLength(1);
    expect(document.getElementById('sayfa-icerigi').hidden).toBe(true);
    expect(document.getElementById('yukleniyor').hidden).toBe(true);
    dugme('Yeniden dene').click();
    await bekleyene(() => !document.getElementById('sayfa-icerigi').hidden);
    expect(metinBul('Sunucu hatası')).toHaveLength(0);
  });
});
