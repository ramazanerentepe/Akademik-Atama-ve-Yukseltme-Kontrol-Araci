import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import SayiMetni from '../src/bilesenler/SayiMetni.jsx';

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

function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), {
      status: durum,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

function uygulamayiCiz() {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Başlangıç sayfası', () => {
  it('kural setinin adını ve düğmeleri gösterir', async () => {
    const fetchSahte = vi.fn(() => yanit(kuralSetiJson));
    vi.stubGlobal('fetch', fetchSahte);
    uygulamayiCiz();

    expect(await screen.findByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hesaplamaya başla' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON yükle' })).toBeInTheDocument();
    expect(fetchSahte.mock.calls[0][0]).toBe('/api/kural-seti');
  });

  it('istek reddedilince hata ve "Tekrar dene" gösterir, düğme yeniden istek atar', async () => {
    const fetchSahte = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementation(() => yanit(kuralSetiJson));
    vi.stubGlobal('fetch', fetchSahte);
    uygulamayiCiz();

    expect(
      await screen.findByText(/Kural seti yüklenemedi, sunucunun çalıştığından emin olun/),
    ).toBeInTheDocument();
    expect(fetchSahte).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));

    expect(await screen.findByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/)).toBeInTheDocument();
    expect(fetchSahte).toHaveBeenCalledTimes(2);
  });
});

describe('SayiMetni', () => {
  it('118.5 değerini "118,5" olarak gösterir', () => {
    render(<SayiMetni deger={118.5} />);
    expect(screen.getByText('118,5')).toBeInTheDocument();
  });
});
