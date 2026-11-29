// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baslat as hesabimBaslat } from '../../frontend/js/admin/hesabim.js';
import { baslat as adminlerBaslat } from '../../frontend/js/admin/adminler.js';
import { adminOnbellek } from '../../frontend/js/admin/oturum.js';
import { SIFRE_KURAL_METNI, sifreHatasi } from '../../frontend/js/admin/sifreKurali.js';
import { acikPencere, alan, bekle, bekleyene, dugme, erisilebilirAciklama, metinBul, yanit, yaz } from './yardimcilar/ortam.js';
import { ANAHTAR, adminOrtaminiSifirla, adminSayfasiAc, bildirimMetni } from './yardimcilar/admin.js';

const BEN = { id: 1, adSoyad: 'Ayşe Yılmaz', eposta: 'ayse@ktun.edu.tr' };
const GUCLU = 'YeniSifre2026abc';

function admin(id, adSoyad, aktif = true) {
  return { id, adSoyad, eposta: `a${id}@ktun.edu.tr`, aktif, olusturmaTarihi: '2026-03-05T10:00:00.000Z' };
}

/** Sunucuyu taklit eder; yazma isteklerini `yazmalar` listesine kaydeder, `cevaplar` ile özelleştirilir. */
function sahteSunucu({ adminler = [], cevaplar = {} } = {}) {
  const yazmalar = [];
  const fetchSahte = vi.fn((yol, secenek = {}) => {
    const method = secenek.method ?? 'GET';
    if (method === 'GET') return yanit(yol.endsWith('/ben') ? BEN : adminler);
    const govde = JSON.parse(secenek.body);
    yazmalar.push({ yol, method, govde, yetki: secenek.headers?.Authorization });
    const ozel = cevaplar[`${method} ${yol}`];
    return ozel ? yanit(ozel.govde, ozel.durum) : yanit({});
  });
  vi.stubGlobal('fetch', fetchSahte);
  return { yazmalar, fetchSahte };
}

beforeEach(() => {
  adminOrtaminiSifirla();
  sessionStorage.setItem(ANAHTAR, 'eski-token');
});

describe('Şifre kuralı', () => {
  it('kısa şifreyi reddeder', () => {
    expect(sifreHatasi('abc123')).toBe('Şifre en az 12 karakter olmalı');
    expect(sifreHatasi('abcdefghij1')).toBe('Şifre en az 12 karakter olmalı');
  });
  it('200 karakterden uzunu reddeder', () => {
    expect(sifreHatasi('a1'.repeat(101))).toBe('Şifre en fazla 200 karakter olabilir');
  });
  it('72 baytı aşan şifreyi reddeder; Türkçe karakter 2 bayt sayılır', () => {
    const mesaj = 'Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)';
    expect(sifreHatasi('a1'.repeat(36))).toBeNull();
    expect(sifreHatasi('a1'.repeat(36) + 'a')).toBe(mesaj);
    expect(sifreHatasi('ç1'.repeat(25))).toBe(mesaj);
    expect(sifreHatasi('ç1'.repeat(24))).toBeNull();
  });
  it('kural sırası: karakter sayısı, 200, bayt, harf/rakam', () => {
    expect(sifreHatasi('ç'.repeat(40))).toBe('Şifre en fazla 72 bayt olabilir (Türkçe karakterler 2 bayt sayılır)');
  });
  it('harf ya da rakam eksikse reddeder; Türkçe harfleri harf sayar', () => {
    expect(sifreHatasi('abcdefghijklm')).toBe('Şifre en az bir harf ve bir rakam içermeli');
    expect(sifreHatasi('1234567890123')).toBe('Şifre en az bir harf ve bir rakam içermeli');
    expect(sifreHatasi('!!!!!!!!!!!!!')).toBe('Şifre en az bir harf ve bir rakam içermeli');
    expect(sifreHatasi('çğıöşü123456')).toBeNull();
  });
  it('e-postayla aynı şifreyi büyük/küçük harf duyarsız reddeder', () => {
    expect(sifreHatasi('Admin12345678@ktun.tr', 'admin12345678@KTUN.tr')).toBe('Şifre e-posta adresiyle aynı olamaz');
    expect(sifreHatasi('Admin12345678@ktun.tr', 'baska@ktun.tr')).toBeNull();
    expect(sifreHatasi('GucluSifre2026x')).toBeNull();
  });
});

describe('Hesabım sayfası', () => {
  async function formuAc() {
    const sayfa = await adminSayfasiAc('hesabim', hesabimBaslat);
    expect(document.getElementById('ben-eposta').textContent).toBe('ayse@ktun.edu.tr');
    return sayfa;
  }
  const formuGonder = () => dugme('Şifreyi değiştir').form.requestSubmit();
  function doldur(m, y, t) {
    yaz(alan('Mevcut şifre'), m);
    yaz(alan('Yeni şifre'), y);
    yaz(alan('Yeni şifre (tekrar)'), t);
  }

  it('adı ve e-postayı gösterir; alanlar şifre türünde ve doğru autocomplete ile gelir', async () => {
    sahteSunucu();
    await formuAc();
    expect(document.getElementById('ben-ad').textContent).toBe('Ayşe Yılmaz');
    expect(alan('Mevcut şifre').type).toBe('password');
    expect(alan('Mevcut şifre').getAttribute('autocomplete')).toBe('current-password');
    expect(alan('Yeni şifre').getAttribute('autocomplete')).toBe('new-password');
    expect(alan('Yeni şifre (tekrar)').type).toBe('password');
    expect(erisilebilirAciklama(alan('Yeni şifre'))).toBe(SIFRE_KURAL_METNI);
  });

  it('kurala uymayan ve eşleşmeyen şifreyi gönderimden önce alan altında gösterir, istek atmaz', async () => {
    const { yazmalar } = sahteSunucu();
    await formuAc();
    doldur('eski', 'kisa1', 'baska');
    formuGonder();
    expect(erisilebilirAciklama(alan('Yeni şifre'))).toBe('Şifre en az 12 karakter olmalı');
    expect(erisilebilirAciklama(alan('Yeni şifre (tekrar)'))).toBe('Şifreler eşleşmiyor');
    expect(alan('Yeni şifre').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(alan('Yeni şifre'));
    expect(yazmalar).toHaveLength(0);
    // Hata canlı güncellenir.
    yaz(alan('Yeni şifre (tekrar)'), 'kisa1');
    expect(erisilebilirAciklama(alan('Yeni şifre (tekrar)'))).toBe('');
  });

  it('boş mevcut şifre ve e-postayla aynı yeni şifre reddedilir', async () => {
    sahteSunucu();
    await formuAc();
    doldur('', 'ayse@ktun.edu.tr1', 'ayse@ktun.edu.tr1');
    formuGonder();
    expect(erisilebilirAciklama(alan('Mevcut şifre'))).toBe('Mevcut şifreyi girin');
    yaz(alan('Yeni şifre'), 'AYSE@ktun.edu.tr');
    expect(erisilebilirAciklama(alan('Yeni şifre'))).toBe('Şifre en az bir harf ve bir rakam içermeli');
  });

  it('başarıda yeni token saklanır, form temizlenir ve bildirim gösterilir', async () => {
    const { yazmalar } = sahteSunucu({ cevaplar: { 'POST /api/admin/sifre': { govde: { token: 'yeni-token' } } } });
    await formuAc();
    doldur('eskiSifre123456', GUCLU, GUCLU);
    formuGonder();
    await bekleyene(() => bildirimMetni() === 'Şifre değiştirildi');
    expect(yazmalar).toEqual([
      { yol: '/api/admin/sifre', method: 'POST', govde: { mevcutSifre: 'eskiSifre123456', yeniSifre: GUCLU }, yetki: 'Bearer eski-token' },
    ]);
    expect(sessionStorage.getItem(ANAHTAR)).toBe('yeni-token');
    expect(alan('Mevcut şifre').value).toBe('');
    expect(alan('Yeni şifre').value).toBe('');
    expect(erisilebilirAciklama(alan('Yeni şifre'))).toBe(SIFRE_KURAL_METNI);
    expect(acikPencere()).toBeNull();
  });

  it('gizli kullanıcı adı alanı e-postayı taşır ve gizlidir', async () => {
    sahteSunucu();
    await formuAc();
    const kullanici = document.querySelector('input[name="username"]');
    expect(kullanici.getAttribute('autocomplete')).toBe('username');
    expect(kullanici.value).toBe('ayse@ktun.edu.tr');
    expect(kullanici.hasAttribute('readonly')).toBe(true);
    expect(kullanici.hidden).toBe(true);
  });

  it('şifre değişiminden sonraki admin isteği yeni token ile gider ve 401 penceresi açılmaz', async () => {
    const { fetchSahte } = sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')],
      cevaplar: { 'POST /api/admin/sifre': { govde: { token: 'yeni-token' } } },
    });
    await formuAc();
    doldur('eskiSifre123456', GUCLU, GUCLU);
    formuGonder();
    await bekleyene(() => bildirimMetni() === 'Şifre değiştirildi');
    // Aynı sekmede Adminler sayfasına geçilir.
    await adminSayfasiAc('adminler', adminlerBaslat);
    expect(metinBul('Mehmet Kaya')).toHaveLength(1);
    const cagri = fetchSahte.mock.calls.find(([yol]) => yol === '/api/admin/adminler');
    expect(cagri[1].headers.Authorization).toBe('Bearer yeni-token');
    expect(acikPencere()).toBeNull();
  });

  it('"Mevcut şifre hatalı" yanıtını mevcut şifre alanında gösterir ve token değişmez', async () => {
    sahteSunucu({ cevaplar: { 'POST /api/admin/sifre': { govde: { hata: 'Mevcut şifre hatalı' }, durum: 400 } } });
    await formuAc();
    doldur('yanlis', GUCLU, GUCLU);
    formuGonder();
    await bekleyene(() => erisilebilirAciklama(alan('Mevcut şifre')) === 'Mevcut şifre hatalı');
    expect(document.querySelector('#sifre-formu-yeri [role="alert"]')).toBeNull();
    expect(sessionStorage.getItem(ANAHTAR)).toBe('eski-token');
    expect(dugme('Şifreyi değiştir').disabled).toBe(false);
  });

  it('diğer sunucu hatalarını uyarı olarak gösterir', async () => {
    sahteSunucu({ cevaplar: { 'POST /api/admin/sifre': { govde: { hata: 'Yeni şifre mevcut şifreyle aynı olamaz' }, durum: 400 } } });
    await formuAc();
    doldur(GUCLU, GUCLU, GUCLU);
    formuGonder();
    await bekleyene(() => document.querySelector('#sifre-formu-yeri [role="alert"]'));
    expect(document.querySelector('#sifre-formu-yeri [role="alert"]').textContent).toBe('Yeni şifre mevcut şifreyle aynı olamaz');
  });

  it('gönderim sürerken düğme kilitlenir ve ikinci gönderim istek atmaz', async () => {
    let bitir;
    const fetchSahte = vi.fn((yol, secenek = {}) => {
      if ((secenek.method ?? 'GET') === 'GET') return yanit(BEN);
      return new Promise((coz) => { bitir = () => coz(new Response(JSON.stringify({ token: 't2' }), { status: 200 })); });
    });
    vi.stubGlobal('fetch', fetchSahte);
    await formuAc();
    doldur('eskiSifre123456', GUCLU, GUCLU);
    formuGonder();
    expect(dugme('Şifreyi değiştir').disabled).toBe(true);
    dugme('Şifreyi değiştir').form.dispatchEvent(new Event('submit', { cancelable: true }));
    bitir();
    await bekleyene(() => !dugme('Şifreyi değiştir').disabled);
    expect(fetchSahte.mock.calls.filter(([, s]) => s?.method === 'POST')).toHaveLength(1);
    expect(sessionStorage.getItem(ANAHTAR)).toBe('t2');
  });
});

describe('Adminler sayfası', () => {
  const satir = (ad) => [...document.querySelectorAll('tbody tr')].find((tr) => tr.textContent.includes(ad));
  const anahtar = (ad) => document.querySelector(`[role="switch"][aria-label="${ad} aktif"]`);
  const ac = () => adminSayfasiAc('adminler', adminlerBaslat);

  it('tablo tarihleri biçimlenmiş listelenir; dar ekran için hücre etiketleri vardır', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    await ac();
    expect(satir('Mehmet Kaya').textContent).toContain('05.03.2026');
    expect([...document.querySelectorAll('th')].map((t) => t.textContent)).toEqual(['Ad soyad', 'E-posta', 'Durum', 'Oluşturma tarihi']);
    expect(satir('Mehmet Kaya').querySelector('[data-etiket="Oluşturma tarihi"]')).not.toBeNull();
    expect(document.querySelector('table').classList.contains('tablo--yigin')).toBe(true);
  });

  it('kendi satırında anahtar kapalıdır ve nedeni gösterilir', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    await ac();
    expect(anahtar('Ayşe Yılmaz').disabled).toBe(true);
    expect(satir('Ayşe Yılmaz').textContent).toContain('(Kendi hesabınız)');
    expect(erisilebilirAciklama(anahtar('Ayşe Yılmaz'))).toBe('(Kendi hesabınız)');
    expect(anahtar('Mehmet Kaya').disabled).toBe(false);
  });

  it('tek aktif admin kalan satırda anahtar kapalıdır ve neden gösterilir', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz', false), admin(2, 'Mehmet Kaya', true)] });
    await ac();
    expect(anahtar('Mehmet Kaya').disabled).toBe(true);
    expect(satir('Mehmet Kaya').textContent).toContain('(Son aktif admin)');
    expect(anahtar('Ayşe Yılmaz').disabled).toBe(true);
  });

  it('pasifleştirme onay ister; onayla PATCH gider, vazgeçince gitmez', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    await ac();
    anahtar('Mehmet Kaya').click();
    let pencere = acikPencere();
    expect(pencere.querySelector('h2').textContent).toBe('Mehmet Kaya pasifleştirilsin mi?');
    expect(pencere.textContent).toContain('Açık oturumları kapanır.');
    expect(anahtar('Mehmet Kaya').checked).toBe(true);
    dugme('Vazgeç', pencere).click();
    expect(acikPencere()).toBeNull();
    // Kapanırken başlık hedef adını korur.
    expect(pencere.querySelector('h2').textContent).toBe('Mehmet Kaya pasifleştirilsin mi?');
    expect(yazmalar).toHaveLength(0);

    anahtar('Mehmet Kaya').click();
    pencere = acikPencere();
    dugme('Pasifleştir', pencere).click();
    await bekleyene(() => yazmalar.length === 1);
    expect(yazmalar[0]).toEqual({ yol: '/api/admin/adminler/2', method: 'PATCH', govde: { aktif: false }, yetki: 'Bearer eski-token' });
  });

  it('Pasifleştir düğmesine çift tıklamak tek istek atar ve hata uyarısı göstermez', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    await ac();
    anahtar('Mehmet Kaya').click();
    const dugmeOgesi = dugme('Pasifleştir', acikPencere());
    dugmeOgesi.click();
    dugmeOgesi.click();
    await bekleyene(() => bildirimMetni() === 'Admin pasifleştirildi');
    await bekle(10);
    expect(yazmalar).toHaveLength(1);
    expect(acikPencere()).toBeNull();
    expect(document.getElementById('islem-hatasi').hidden).toBe(true);
  });

  it('işlem sürerken tüm anahtarlar kapalıdır; hata kapatılabilir uyarıdır', async () => {
    let bitir;
    const fetchSahte = vi.fn((yol, secenek = {}) => {
      if ((secenek.method ?? 'GET') === 'GET') return yanit(yol.endsWith('/ben') ? BEN : [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya', false), admin(3, 'Ali Can')]);
      return new Promise((coz) => { bitir = () => coz(new Response('{"hata":"Admin bulunamadı"}', { status: 404 })); });
    });
    vi.stubGlobal('fetch', fetchSahte);
    await ac();
    anahtar('Mehmet Kaya').click();
    expect(anahtar('Ali Can').disabled).toBe(true);
    bitir();
    await bekleyene(() => metinBul('Admin bulunamadı').length === 1);
    expect(anahtar('Ali Can').disabled).toBe(false);
    expect(anahtar('Mehmet Kaya').checked).toBe(false);
    dugme('Kapat').click();
    expect(metinBul('Admin bulunamadı')).toHaveLength(0);
  });

  it('kendi bilgisi yüklenene kadar tüm anahtarlar kapalıdır', async () => {
    let benCoz;
    vi.stubGlobal('fetch', vi.fn((yol) =>
      yol.endsWith('/ben')
        ? new Promise((coz) => { benCoz = () => coz(new Response(JSON.stringify(BEN), { status: 200 })); })
        : yanit([admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')])));
    window.history.replaceState(null, '', '/admin/adminler.html');
    const { sayfaYukle } = await import('./yardimcilar/ortam.js');
    sayfaYukle('admin/adminler');
    const sayfa = adminlerBaslat({ git: vi.fn() });
    await sayfa.liste.yukle();
    expect(anahtar('Mehmet Kaya').disabled).toBe(true);
    benCoz();
    await bekleyene(() => !anahtar('Mehmet Kaya').disabled);
  });

  it('çıkış yapınca yönetim önbelleği silinir', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    const { git } = await ac();
    expect(adminOnbellek.al('admin-ben')).toEqual(BEN);
    expect(adminOnbellek.varMi('admin-adminler')).toBe(true);
    dugme('Çıkış').click();
    expect(adminOnbellek.varMi('admin-ben')).toBe(false);
    expect(adminOnbellek.varMi('admin-adminler')).toBe(false);
    expect(metinBul('Mehmet Kaya')).toHaveLength(0);
    expect(git).toHaveBeenCalledWith('/admin/giris.html');
  });

  it('pasif admini onaysız etkinleştirir', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya', false)] });
    await ac();
    anahtar('Mehmet Kaya').click();
    await bekleyene(() => yazmalar.length === 1);
    expect(acikPencere()).toBeNull();
    expect(yazmalar[0].govde).toEqual({ aktif: true });
    await bekleyene(() => bildirimMetni() === 'Admin etkinleştirildi');
  });

  function ekleFormunuDoldur({ eposta = 'yeni@ktun.edu.tr', sifre = GUCLU, tekrar = GUCLU } = {}) {
    dugme('Admin ekle').click();
    const pencere = acikPencere();
    expect(pencere.textContent).toMatch(/güvenli bir kanaldan/);
    yaz(alan('Ad soyad', pencere), 'Yeni Admin');
    yaz(alan('E-posta', pencere), eposta);
    yaz(alan('Geçici şifre', pencere), sifre);
    yaz(alan('Geçici şifre (tekrar)', pencere), tekrar);
    return pencere;
  }

  it('admin ekleme başarıda pencereyi kapatır, listeyi yeniler ve bildirim gösterir', async () => {
    const { yazmalar, fetchSahte } = sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz')],
      cevaplar: { 'POST /api/admin/adminler': { govde: admin(3, 'Yeni Admin'), durum: 201 } },
    });
    await ac();
    const pencere = ekleFormunuDoldur();
    expect(alan('Ad soyad', pencere).getAttribute('autocomplete')).toBe('off');
    expect(alan('Geçici şifre', pencere).getAttribute('autocomplete')).toBe('new-password');
    dugme('Ekle', pencere).click();
    await bekleyene(() => bildirimMetni() === 'Admin eklendi');
    expect(yazmalar[0].govde).toEqual({ adSoyad: 'Yeni Admin', eposta: 'yeni@ktun.edu.tr', sifre: GUCLU });
    expect(acikPencere()).toBeNull();
    await bekleyene(() => fetchSahte.mock.calls.filter(([yol, s]) => yol === '/api/admin/adminler' && (s?.method ?? 'GET') === 'GET').length > 1);
    // Yeniden açılan pencere boş başlar.
    dugme('Admin ekle').click();
    expect(alan('Ad soyad', acikPencere()).value).toBe('');
  });

  it('409 hatasını pencerede gösterir ve pencere açık kalır', async () => {
    sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz')],
      cevaplar: { 'POST /api/admin/adminler': { govde: { hata: 'Bu e-posta zaten kayıtlı' }, durum: 409 } },
    });
    await ac();
    const pencere = ekleFormunuDoldur();
    dugme('Ekle', pencere).click();
    await bekleyene(() => pencere.querySelector('[role="alert"]'));
    expect(pencere.querySelector('[role="alert"]').textContent).toBe('Bu e-posta zaten kayıtlı');
    expect(acikPencere()).toBe(pencere);
  });

  it('400 hatasını ayrıntısıyla pencerede gösterir', async () => {
    sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz')],
      cevaplar: { 'POST /api/admin/adminler': { govde: { hata: 'Geçersiz istek', ayrinti: ['eposta'] }, durum: 400 } },
    });
    await ac();
    const pencere = ekleFormunuDoldur();
    dugme('Ekle', pencere).click();
    await bekleyene(() => pencere.querySelector('[role="alert"]'));
    expect(pencere.querySelector('[role="alert"]').textContent).toBe('Geçersiz istek: eposta');
  });

  it('zayıf ve e-postayla aynı şifreyi, geçersiz e-postayı istek atmadan doğrular', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz')] });
    await ac();
    const pencere = ekleFormunuDoldur({ sifre: 'kisa', tekrar: 'kisa2' });
    dugme('Ekle', pencere).click();
    expect(erisilebilirAciklama(alan('Geçici şifre', pencere))).toBe('Şifre en az 12 karakter olmalı');
    expect(erisilebilirAciklama(alan('Geçici şifre (tekrar)', pencere))).toBe('Şifreler eşleşmiyor');
    yaz(alan('E-posta', pencere), 'gecersiz');
    expect(erisilebilirAciklama(alan('E-posta', pencere))).toBe('Geçerli bir e-posta girin');
    yaz(alan('E-posta', pencere), 'yeni12345678@ktun.tr');
    yaz(alan('Geçici şifre', pencere), 'YENI12345678@ktun.tr');
    expect(erisilebilirAciklama(alan('Geçici şifre', pencere))).toBe('Şifre e-posta adresiyle aynı olamaz');
    expect(yazmalar).toHaveLength(0);
  });

  it('gönderim sürerken pencere Esc ile kapanmaz ve düğmeler kilitlidir', async () => {
    let bitir;
    vi.stubGlobal('fetch', vi.fn((yol, secenek = {}) => {
      if ((secenek.method ?? 'GET') === 'GET') return yanit(yol.endsWith('/ben') ? BEN : [admin(1, 'Ayşe Yılmaz')]);
      return new Promise((coz) => { bitir = () => coz(new Response('{}', { status: 201 })); });
    }));
    await ac();
    const pencere = ekleFormunuDoldur();
    dugme('Ekle', pencere).click();
    expect(dugme('Ekle', pencere).disabled).toBe(true);
    expect(dugme('Vazgeç', pencere).disabled).toBe(true);
    pencere.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(acikPencere()).toBe(pencere);
    bitir();
    await bekleyene(() => !acikPencere());
  });
});
