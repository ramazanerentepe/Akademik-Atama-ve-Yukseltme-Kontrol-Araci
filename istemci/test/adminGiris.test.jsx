import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from '../src/App.jsx';
import AdminKorumasi from '../src/sayfalar/admin/AdminKorumasi.jsx';
import AdminGiris from '../src/sayfalar/admin/AdminGiris.jsx';
import { adminOturumunuSifirla, useAdminIstek, useAdminOturum } from '../src/api/kancalar.js';
import { kuralSeti as seed } from './yardimcilar/kuralSeti.js';

const ANAHTAR = 'akademik-puan-admin';
const ayarlar = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: durum, headers: { 'Content-Type': 'application/json' } }),
  );
}

/** Geniş (kalıcı Drawer) ya da dar (menü düğmeli) ekranı taklit eder. */
function ekranGenisligi(genis) {
  vi.stubGlobal('matchMedia', (sorgu) => ({
    matches: genis, media: sorgu, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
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
    ekranGenisligi(true);
    uygulamayiCiz('/admin/puanlar');
    for (const ad of ['Puanlar', 'Ek-1', 'Tavanlar', 'Koşullar', 'Siteye dön']) {
      expect(await screen.findByRole('link', { name: ad })).toBeInTheDocument();
    }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Çıkış' }));
    expect(await screen.findByRole('heading', { name: 'Yönetim girişi' })).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });

  it('etkin sayfa aria-current taşır, diğerleri taşımaz', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    vi.stubGlobal('fetch', vi.fn());
    ekranGenisligi(true);
    uygulamayiCiz('/admin/ek1');
    expect(await screen.findByRole('link', { name: 'Ek-1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Puanlar' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Tavanlar' })).not.toHaveAttribute('aria-current');
  });

  it('dar ekranda menü düğmesi geçici Drawer açar', async () => {
    sessionStorage.setItem(ANAHTAR, 'tok');
    vi.stubGlobal('fetch', vi.fn());
    ekranGenisligi(false);
    uygulamayiCiz('/admin/puanlar');
    expect(screen.queryByRole('link', { name: 'Ek-1' })).not.toBeInTheDocument();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Menüyü aç' }));
    expect(await screen.findByRole('link', { name: 'Ek-1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Puanlar' })).toHaveAttribute('aria-current', 'page');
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

  it('sessionStorage yazılamazsa eski kayıt yeni tokenın önüne geçmez', () => {
    sessionStorage.setItem(ANAHTAR, 'eski');
    adminOturumunuSifirla();
    const { result } = renderHook(() => useAdminOturum());
    expect(result.current.token).toBe('eski');
    const yazma = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    act(() => result.current.tokenGuncelle('yeni'));
    expect(result.current.token).toBe('yeni');
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
    yazma.mockRestore();
    act(() => result.current.cikisYap());
    expect(result.current.token).toBe('');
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
    const kullanici = userEvent.setup();
    await kullanici.click(screen.getByRole('button', { name: 'Getir' }));

    // 401 sayfayı hemen kapatmaz; önce uyarı penceresi çıkar, onaydan sonra oturum temizlenir.
    const pencere = await screen.findByRole('dialog');
    expect(sessionStorage.getItem(ANAHTAR)).toBe('eski-token');
    await kullanici.click(within(pencere).getByRole('button', { name: 'Girişe git' }));

    expect(await screen.findByText('Oturum süresi doldu, yeniden giriş yapın')).toBeInTheDocument();
    await waitFor(() => expect(sessionStorage.getItem(ANAHTAR)).toBeNull());
    expect(fetchSahte.mock.calls[0][1].headers.Authorization).toBe('Bearer eski-token');
  });
});

describe('Süresi dolan oturumda düzenleme kaybı', () => {
  const MESAJ = 'Oturum süresi doldu, yeniden giriş yapın';

  function sunucu() {
    vi.stubGlobal(
      'fetch',
      vi.fn((yol, secenek = {}) => {
        if (yol === '/api/admin/giris') return yanit({ token: 'yeni-token' });
        if ((secenek.method ?? 'GET') === 'GET') return yanit(seed);
        return yanit({ hata: 'Oturum geçersiz, yeniden giriş yapın' }, 401);
      }),
    );
  }

  it('Ek-1 düzenlemesi sırasında 401: editör açık kalır, pencere uyarır; onayla girişe, girişten sonra Ek-1e döner', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    sunucu();
    uygulamayiCiz('/admin/ek1');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Satır 1 ilk isim' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,9');
    await kullanici.click(screen.getByRole('button', { name: 'Kaydet' }));

    const pencere = await screen.findByRole('dialog');
    expect(pencere).toHaveTextContent(MESAJ);
    expect(pencere).toHaveTextContent('Ek-1 tablosunda kaydedilmemiş düzenlemeler var');
    expect(pencere).toHaveTextContent('kaybolacak');
    // Editör hâlâ bağlı ve girilen değer duruyor.
    expect(screen.getByDisplayValue('0,9')).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBe('eski-token');

    await kullanici.click(within(pencere).getByRole('button', { name: 'Girişe git' }));
    expect(await screen.findByRole('heading', { name: 'Yönetim girişi' })).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();

    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(await screen.findByRole('heading', { name: 'Ek-1' })).toBeInTheDocument();
  });

  it('düzenleme yokken pencere yine açılır ama düzenleme kaybından söz etmez', async () => {
    sessionStorage.setItem(ANAHTAR, 'eski-token');
    sunucu();
    uygulamayiCiz('/admin/ek1');
    await screen.findByRole('textbox', { name: 'Satır 1 ilk isim' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Kaydet' }));
    const pencere = await screen.findByRole('dialog');
    expect(pencere).toHaveTextContent(MESAJ);
    expect(pencere).not.toHaveTextContent('Ek-1 tablosunda');
  });

  it('token yokken istenen yönetim sayfası girişten sonra açılır', async () => {
    sunucu();
    uygulamayiCiz('/admin/tavanlar');
    await girisDoldur('admin@ktun.edu.tr', 'sifre123');
    expect(await screen.findByRole('heading', { name: 'Tavanlar' })).toBeInTheDocument();
  });
});
