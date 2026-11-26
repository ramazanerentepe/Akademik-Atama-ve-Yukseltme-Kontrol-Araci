import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from '../src/App.jsx';
import AdminKorumasi from '../src/sayfalar/admin/AdminKorumasi.jsx';
import AdminGiris from '../src/sayfalar/admin/AdminGiris.jsx';
import { adminOturumunuSifirla, useAdminIstek } from '../src/api/kancalar.js';

const ANAHTAR = 'akademik-puan-admin';
const ayarlar = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: durum, headers: { 'Content-Type': 'application/json' } }),
  );
}

function uygulamayiCiz(yol) {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={[yol]} future={ayarlar}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function girisDoldur(eposta, sifre) {
  const kullanici = userEvent.setup();
  await kullanici.type(screen.getByLabelText(/E-posta/), eposta);
  await kullanici.type(screen.getByLabelText(/Şifre/), sifre);
  await kullanici.click(screen.getByRole('button', { name: 'Giriş yap' }));
}

beforeEach(() => {
  sessionStorage.clear();
  adminOturumunuSifirla();
});
afterEach(() => vi.unstubAllGlobals());

describe('Admin girişi', () => {
  it('doğru girişte token saklanır ve /admin/puanlar açılır', async () => {
    const fetchSahte = vi.fn(() => yanit({ token: 'gizli-token' }));
    vi.stubGlobal('fetch', fetchSahte);
    uygulamayiCiz('/admin/giris');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');

    expect(await screen.findByRole('heading', { name: 'Puanlar' })).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBe('gizli-token');
    const [yol, secenek] = fetchSahte.mock.calls[0];
    expect(yol).toBe('/api/admin/giris');
    expect(JSON.parse(secenek.body)).toEqual({ eposta: 'admin@ktun.edu.tr', sifre: 'sifre123' });
    expect(screen.queryByText('gizli-token')).not.toBeInTheDocument();
  });

  it('yanlış girişte hata iletisi gösterir ve token saklamaz', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ hata: 'E-posta veya şifre hatalı' }, 401)));
    uygulamayiCiz('/admin/giris');
    await girisDoldur('admin@ktun.edu.tr', 'yanlis');

    expect(await screen.findByText('E-posta veya şifre hatalı')).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });

  it('token yokken /admin/puanlar giriş sayfasına yönlenir', async () => {
    vi.stubGlobal('fetch', vi.fn());
    uygulamayiCiz('/admin/puanlar');
    expect(await screen.findByRole('heading', { name: 'Yönetim girişi' })).toBeInTheDocument();
  });

  it('menüde bölümler, Siteye dön ve Çıkış bulunur; çıkış oturumu siler', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    vi.stubGlobal('fetch', vi.fn());
    uygulamayiCiz('/admin/puanlar');
    for (const ad of ['Puanlar', 'Ek-1', 'Tavanlar', 'Koşullar', 'Siteye dön']) {
      expect(await screen.findByRole('link', { name: ad })).toBeInTheDocument();
    }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Çıkış' }));
    expect(await screen.findByRole('heading', { name: 'Yönetim girişi' })).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });
});

describe('Giriş sağlamlığı', () => {
  it('sessionStorage hata verirse oturum sekme ömrü boyunca bellekte çalışır', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim yok');
    });
    vi.stubGlobal('fetch', vi.fn(() => yanit({ token: 'bellek-token' })));
    uygulamayiCiz('/admin/giris');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(await screen.findByRole('heading', { name: 'Puanlar' })).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('token içermeyen 200 yanıtı formda Geçersiz yanıt hatası gösterir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({})));
    uygulamayiCiz('/admin/giris');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(await screen.findByText('Geçersiz yanıt')).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });
});

describe('401 yanıtı', () => {
  it('eski token için gelen geç 401 yeni oturumu kapatmaz', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski');
    let bitir;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((coz) => { bitir = () => coz(new Response('{"hata":"x"}', { status: 401 })); })));
    function Probe() {
      const istek = useAdminIstek();
      return <button onClick={() => istek('/api/admin/puanlar').catch(() => {})}>Getir</button>;
    }
    render(
      <MemoryRouter initialEntries={['/admin/x']} future={ayarlar}>
        <Routes>
          <Route path="/admin/giris" element={<AdminGiris />} />
          <Route path="/admin" element={<AdminKorumasi />}>
            <Route path="x" element={<Probe />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Getir' }));
    sessionStorage.setItem(ANAHTAR, 'yeni');
    bitir();
    await new Promise((r) => setTimeout(r, 50));
    expect(sessionStorage.getItem(ANAHTAR)).toBe('yeni');
    expect(screen.getByRole('button', { name: 'Getir' })).toBeInTheDocument();
  });

  function Sorgu() {
    const istek = useAdminIstek();
    return <button onClick={() => istek('/api/admin/puanlar').catch(() => {})}>Getir</button>;
  }

  it('oturumu temizler ve iletiyle girişe yönlendirir', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    const fetchSahte = vi.fn(() => yanit({ hata: 'Oturum geçersiz, yeniden giriş yapın' }, 401));
    vi.stubGlobal('fetch', fetchSahte);
    render(
      <MemoryRouter initialEntries={['/admin/x']} future={ayarlar}>
        <Routes>
          <Route path="/admin/giris" element={<AdminGiris />} />
          <Route path="/admin" element={<AdminKorumasi />}>
            <Route path="x" element={<Sorgu />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Getir' }));

    expect(await screen.findByText('Oturum süresi doldu, yeniden giriş yapın')).toBeInTheDocument();
    await waitFor(() => expect(sessionStorage.getItem(ANAHTAR)).toBeNull());
    expect(fetchSahte.mock.calls[0][1].headers.Authorization).toBe('Bearer eski-token');
  });
});
