import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import { adminOturumunuSifirla } from '../src/api/kancalar.js';

const ANAHTAR = 'akademik-puan-admin';
const ayarlar = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: durum, headers: { 'Content-Type': 'application/json' } }),
  );
}

const BEN = { id: 1, adSoyad: 'Ayşe Yılmaz', eposta: 'ayse@ktun.edu.tr' };

function admin(id, adSoyad, aktif = true) {
  return { id, adSoyad, eposta: `a${id}@ktun.edu.tr`, aktif, olusturmaTarihi: '2026-03-05T10:00:00.000Z' };
}

/** Sunucuyu taklit eder; yazma isteklerini `yazmalar` listesine kaydeder, `cevaplar` ile özelleştirilir. */
function sahteSunucu({ adminler, cevaplar = {} }) {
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

function ciz(yol) {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={[yol]} future={ayarlar}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem(ANAHTAR, 'eski-token');
  adminOturumunuSifirla();
});
afterEach(() => vi.unstubAllGlobals());

const GUCLU = 'YeniSifre2026abc';

describe('Hesabım sayfası', () => {
  async function formuAc() {
    ciz('/admin/hesabim');
    expect(await screen.findByText('ayse@ktun.edu.tr')).toBeInTheDocument();
    return userEvent.setup();
  }
  const alan = (ad) => screen.getByLabelText(ad);

  it('adı ve e-postayı gösterir; alanlar şifre türünde ve doğru autocomplete ile gelir', async () => {
    sahteSunucu({ adminler: [] });
    await formuAc();
    expect(screen.getByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(alan('Mevcut şifre')).toHaveAttribute('type', 'password');
    expect(alan('Mevcut şifre')).toHaveAttribute('autocomplete', 'current-password');
    expect(alan('Yeni şifre')).toHaveAttribute('autocomplete', 'new-password');
    expect(alan('Yeni şifre (tekrar)')).toHaveAttribute('type', 'password');
  });

  it('kurala uymayan ve eşleşmeyen şifreyi gönderimden önce alan altında gösterir, istek atmaz', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [] });
    const k = await formuAc();
    await k.type(alan('Mevcut şifre'), 'eski');
    await k.type(alan('Yeni şifre'), 'kisa1');
    await k.type(alan('Yeni şifre (tekrar)'), 'baska');
    await k.click(screen.getByRole('button', { name: 'Şifreyi değiştir' }));
    expect(await screen.findByText('Şifre en az 12 karakter olmalı')).toBeInTheDocument();
    expect(screen.getByText('Şifreler eşleşmiyor')).toBeInTheDocument();
    expect(yazmalar).toHaveLength(0);
  });

  it('başarıda yeni token saklanır, form temizlenir ve bildirim gösterilir', async () => {
    const { yazmalar } = sahteSunucu({
      adminler: [],
      cevaplar: { 'POST /api/admin/sifre': { govde: { token: 'yeni-token' } } },
    });
    const k = await formuAc();
    await k.type(alan('Mevcut şifre'), 'eskiSifre123456');
    await k.type(alan('Yeni şifre'), GUCLU);
    await k.type(alan('Yeni şifre (tekrar)'), GUCLU);
    await k.click(screen.getByRole('button', { name: 'Şifreyi değiştir' }));

    expect(await screen.findByText('Şifre değiştirildi')).toBeInTheDocument();
    expect(yazmalar).toEqual([
      {
        yol: '/api/admin/sifre',
        method: 'POST',
        govde: { mevcutSifre: 'eskiSifre123456', yeniSifre: GUCLU },
        yetki: 'Bearer eski-token',
      },
    ]);
    expect(sessionStorage.getItem(ANAHTAR)).toBe('yeni-token');
    expect(alan('Mevcut şifre')).toHaveValue('');
    expect(alan('Yeni şifre')).toHaveValue('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('"Mevcut şifre hatalı" yanıtını mevcut şifre alanında gösterir ve token değişmez', async () => {
    sahteSunucu({
      adminler: [],
      cevaplar: { 'POST /api/admin/sifre': { govde: { hata: 'Mevcut şifre hatalı' }, durum: 400 } },
    });
    const k = await formuAc();
    await k.type(alan('Mevcut şifre'), 'yanlis');
    await k.type(alan('Yeni şifre'), GUCLU);
    await k.type(alan('Yeni şifre (tekrar)'), GUCLU);
    await k.click(screen.getByRole('button', { name: 'Şifreyi değiştir' }));
    expect(await screen.findByText('Mevcut şifre hatalı')).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBe('eski-token');
    expect(screen.getByRole('button', { name: 'Şifreyi değiştir' })).toBeEnabled();
  });

  it('diğer sunucu hatalarını uyarı olarak gösterir', async () => {
    sahteSunucu({
      adminler: [],
      cevaplar: { 'POST /api/admin/sifre': { govde: { hata: 'Yeni şifre mevcut şifreyle aynı olamaz' }, durum: 400 } },
    });
    const k = await formuAc();
    await k.type(alan('Mevcut şifre'), GUCLU);
    await k.type(alan('Yeni şifre'), GUCLU);
    await k.type(alan('Yeni şifre (tekrar)'), GUCLU);
    await k.click(screen.getByRole('button', { name: 'Şifreyi değiştir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Yeni şifre mevcut şifreyle aynı olamaz');
  });

  it('gönderim sürerken düğme kilitlenir', async () => {
    let bitir;
    vi.stubGlobal(
      'fetch',
      vi.fn((yol, secenek = {}) => {
        if ((secenek.method ?? 'GET') === 'GET') return yanit(BEN);
        return new Promise((coz) => {
          bitir = () => coz(new Response(JSON.stringify({ token: 't2' }), { status: 200 }));
        });
      }),
    );
    const k = await formuAc();
    await k.type(alan('Mevcut şifre'), 'eskiSifre123456');
    await k.type(alan('Yeni şifre'), GUCLU);
    await k.type(alan('Yeni şifre (tekrar)'), GUCLU);
    await k.click(screen.getByRole('button', { name: 'Şifreyi değiştir' }));
    expect(screen.getByRole('button', { name: 'Şifreyi değiştir' })).toBeDisabled();
    bitir();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Şifreyi değiştir' })).toBeEnabled());
  });
});

describe('Adminler sayfası', () => {
  const satir = (ad) => screen.getByRole('row', { name: new RegExp(ad) });

  it('menüde bağlantılar bulunur ve tablo tarihleri biçimlenmiş listelenir', async () => {
    vi.stubGlobal('matchMedia', (sorgu) => ({
      matches: true, media: sorgu, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    }));
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    ciz('/admin/adminler');
    expect(await screen.findByText('Mehmet Kaya')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Adminler' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hesabım' })).toBeInTheDocument();
    expect(within(satir('Mehmet Kaya')).getByText('05.03.2026')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Oluşturma tarihi' })).toBeInTheDocument();
  });

  it('kendi satırında anahtar kapalıdır ve nedeni gösterilir', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    ciz('/admin/adminler');
    await screen.findByText('Mehmet Kaya');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Ayşe Yılmaz aktif' })).toBeDisabled());
    expect(within(satir('Ayşe Yılmaz')).getByText('(Kendi hesabınız)')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Mehmet Kaya aktif' })).toBeEnabled();
  });

  it('tek aktif admin kalan satırda anahtar kapalıdır ve neden gösterilir', async () => {
    sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz', false), admin(2, 'Mehmet Kaya', true)] });
    ciz('/admin/adminler');
    await screen.findByText('Mehmet Kaya');
    expect(screen.getByRole('checkbox', { name: 'Mehmet Kaya aktif' })).toBeDisabled();
    expect(within(satir('Mehmet Kaya')).getByText('(Son aktif admin)')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Ayşe Yılmaz aktif' })).toBeDisabled();
  });

  it('pasifleştirme onay ister; onayla PATCH gider, vazgeçince gitmez', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya')] });
    ciz('/admin/adminler');
    const k = userEvent.setup();
    await screen.findByText('Mehmet Kaya');
    await k.click(screen.getByRole('checkbox', { name: 'Mehmet Kaya aktif' }));
    const pencere = await screen.findByRole('dialog');
    expect(within(pencere).getByText('Mehmet Kaya pasifleştirilsin mi?')).toBeInTheDocument();
    expect(within(pencere).getByText('Açık oturumları kapanır.')).toBeInTheDocument();
    await k.click(within(pencere).getByRole('button', { name: 'Vazgeç' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(yazmalar).toHaveLength(0);

    await k.click(screen.getByRole('checkbox', { name: 'Mehmet Kaya aktif' }));
    await k.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Pasifleştir' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0]).toEqual({
      yol: '/api/admin/adminler/2',
      method: 'PATCH',
      govde: { aktif: false },
      yetki: 'Bearer eski-token',
    });
  });

  it('pasif admini onaysız etkinleştirir', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz'), admin(2, 'Mehmet Kaya', false)] });
    ciz('/admin/adminler');
    const k = userEvent.setup();
    await screen.findByText('Mehmet Kaya');
    await k.click(screen.getByRole('checkbox', { name: 'Mehmet Kaya aktif' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0].govde).toEqual({ aktif: true });
  });

  async function ekleFormunuDoldur(k, { eposta = 'yeni@ktun.edu.tr' } = {}) {
    await k.click(screen.getByRole('button', { name: 'Admin ekle' }));
    const pencere = await screen.findByRole('dialog');
    expect(within(pencere).getByText(/güvenli bir kanaldan/)).toBeInTheDocument();
    await k.type(within(pencere).getByLabelText('Ad soyad'), 'Yeni Admin');
    await k.type(within(pencere).getByLabelText('E-posta'), eposta);
    await k.type(within(pencere).getByLabelText('Geçici şifre'), GUCLU);
    await k.type(within(pencere).getByLabelText('Geçici şifre (tekrar)'), GUCLU);
    return pencere;
  }

  it('admin ekleme başarıda pencereyi kapatır, listeyi yeniler ve bildirim gösterir', async () => {
    const { yazmalar, fetchSahte } = sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz')],
      cevaplar: { 'POST /api/admin/adminler': { govde: admin(3, 'Yeni Admin'), durum: 201 } },
    });
    ciz('/admin/adminler');
    const k = userEvent.setup();
    await screen.findByText('Ayşe Yılmaz');
    const pencere = await ekleFormunuDoldur(k);
    await k.click(within(pencere).getByRole('button', { name: 'Ekle' }));
    expect(await screen.findByText('Admin eklendi')).toBeInTheDocument();
    expect(yazmalar[0].govde).toEqual({ adSoyad: 'Yeni Admin', eposta: 'yeni@ktun.edu.tr', sifre: GUCLU });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(fetchSahte.mock.calls.filter(([yol, s]) => yol === '/api/admin/adminler' && s?.method === 'GET').length).toBeGreaterThan(1),
    );
  });

  it('409 hatasını pencerede gösterir ve pencere açık kalır', async () => {
    sahteSunucu({
      adminler: [admin(1, 'Ayşe Yılmaz')],
      cevaplar: { 'POST /api/admin/adminler': { govde: { hata: 'Bu e-posta zaten kayıtlı' }, durum: 409 } },
    });
    ciz('/admin/adminler');
    const k = userEvent.setup();
    await screen.findByText('Ayşe Yılmaz');
    const pencere = await ekleFormunuDoldur(k);
    await k.click(within(pencere).getByRole('button', { name: 'Ekle' }));
    expect(await within(pencere).findByText('Bu e-posta zaten kayıtlı')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('zayıf şifreyi istek atmadan doğrular', async () => {
    const { yazmalar } = sahteSunucu({ adminler: [admin(1, 'Ayşe Yılmaz')] });
    ciz('/admin/adminler');
    const k = userEvent.setup();
    await screen.findByText('Ayşe Yılmaz');
    await k.click(screen.getByRole('button', { name: 'Admin ekle' }));
    const pencere = await screen.findByRole('dialog');
    await k.type(within(pencere).getByLabelText('Ad soyad'), 'Yeni Admin');
    await k.type(within(pencere).getByLabelText('E-posta'), 'yeni@ktun.edu.tr');
    await k.type(within(pencere).getByLabelText('Geçici şifre'), 'kisa');
    await k.type(within(pencere).getByLabelText('Geçici şifre (tekrar)'), 'kisa');
    await k.click(within(pencere).getByRole('button', { name: 'Ekle' }));
    expect(await within(pencere).findByText('Şifre en az 12 karakter olmalı')).toBeInTheDocument();
    expect(yazmalar).toHaveLength(0);
  });
});
