import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

let istemciSon;

function uygulamayiCiz() {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  istemciSon = istemci;
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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

    expect((await screen.findAllByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1, name: 'Akademik Puan Hesaplayıcı' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hesaplamaya başla' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kayıtlı hesabı yükle (JSON)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yönetim' })).toHaveAttribute('href', '/admin');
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

    expect((await screen.findAllByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/)).length).toBeGreaterThan(0);
    expect(fetchSahte).toHaveBeenCalledTimes(2);
  });
});

describe('Dayanıklılık', () => {
  it('arka plan yenilemesi başarısız olsa da sayfa görünür kalır', async () => {
    const fetchSahte = vi
      .fn()
      .mockImplementationOnce(() => yanit(kuralSetiJson))
      .mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchSahte);
    uygulamayiCiz();
    expect((await screen.findAllByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/)).length).toBeGreaterThan(0);

    await istemciSon.refetchQueries({ queryKey: ['kural-seti'] });

    expect(fetchSahte).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText(/KTÜN Akademik Atama-Yükseltme Ölçütleri/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Kural seti yüklenemedi/)).not.toBeInTheDocument();
  });

  it('bozuk kural seti yükü hata ve "Tekrar dene" olarak görünür', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit({ ...kuralSetiJson, faaliyetTurleri: [{ kod: 'X', ad: 'x', kategori: 'A', puanlamaYontemi: 'YOK_BOYLE' }] })));
    uygulamayiCiz();
    expect(await screen.findByText(/Kural seti yüklenemedi/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tekrar dene' })).toBeInTheDocument();
  });

  it('bilinmeyen yol ana sayfaya yönlenir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={istemci}>
        <MemoryRouter initialEntries={['/yok']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Hesaplamaya başla' })).toBeInTheDocument();
  });
});

describe('Kayıtlı hesap', () => {
  afterEach(() => localStorage.clear());

  it('kayıtlı hesap yokken "Kaldığın yerden devam et" görünmez', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    uygulamayiCiz();
    await screen.findByRole('button', { name: 'Hesaplamaya başla' });
    expect(screen.queryByRole('button', { name: 'Kaldığın yerden devam et' })).not.toBeInTheDocument();
  });

  it('kayıtlı hesap varken "Kaldığın yerden devam et" görünür', async () => {
    localStorage.setItem(
      'akademik-puan-kayit',
      JSON.stringify({
        surum: 1,
        kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi,
        aday: { kadro: 'DOCENT', temelAlan: null, doktoraTarihi: '', docentlikTarihi: '', sonAtamaTarihi: '', beyanlar: {} },
        faaliyetler: [],
      }),
    );
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    uygulamayiCiz();
    expect(await screen.findByRole('button', { name: 'Kaldığın yerden devam et' })).toBeInTheDocument();
  });
});

describe('Hesaplamaya başla', () => {
  const faaliyet = (id, baslik) => ({
    id, kod: 'A-1a', baslik, secenek: null, tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1,
    baslicaEser: false, ozellikler: {},
  });
  const KAYIT = {
    surum: 1,
    kuralSetiGuncellenme: 'eski-damga',
    aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', docentlikTarihi: '', sonAtamaTarihi: '', beyanlar: {} },
    faaliyetler: [faaliyet('a', 'Makale'), faaliyet('b', 'Makale 2')],
  };
  const kayitOku = () => JSON.parse(localStorage.getItem('akademik-puan-kayit'));

  afterEach(() => localStorage.clear());

  it('kayıt yokken pencere açmadan 1. adıma gider', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    uygulamayiCiz();
    await userEvent.click(await screen.findByRole('button', { name: 'Hesaplamaya başla' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Doçent' })).toBeInTheDocument();
  });

  it('kayıt varken onay penceresi açılır; Vazgeç hiçbir şeyi değiştirmez', async () => {
    localStorage.setItem('akademik-puan-kayit', JSON.stringify(KAYIT));
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    uygulamayiCiz();
    await userEvent.click(await screen.findByRole('button', { name: 'Hesaplamaya başla' }));
    const pencere = await screen.findByRole('dialog', { name: 'Yeni hesap başlatılsın mı?' });
    expect(pencere).toHaveAccessibleDescription(
      'Yeni hesap başlatılırsa bu tarayıcıdaki önceki hesap (2 faaliyet) silinir. İsterseniz önce JSON olarak indirin.',
    );
    await userEvent.click(within(pencere).getByRole('button', { name: 'Vazgeç' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(kayitOku()).toEqual(KAYIT);
    expect(screen.getByRole('button', { name: 'Kaldığın yerden devam et' })).toBeInTheDocument();
  });

  it('"Önce JSON indir" indirir ve pencere açık kalır', async () => {
    localStorage.setItem('akademik-puan-kayit', JSON.stringify(KAYIT));
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    const olustur = vi.fn(() => 'blob:sahte');
    URL.createObjectURL = olustur;
    URL.revokeObjectURL = vi.fn();
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    uygulamayiCiz();
    await userEvent.click(await screen.findByRole('button', { name: 'Hesaplamaya başla' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Önce JSON indir' }));
    expect(olustur).toHaveBeenCalledTimes(1);
    expect(tikla).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(kayitOku()).toEqual(KAYIT);
    tikla.mockRestore();
  });

  it('"Sil ve yeni başlat" boş durum, güncel damga ve 1. adımla başlatır', async () => {
    localStorage.setItem('akademik-puan-kayit', JSON.stringify(KAYIT));
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
    uygulamayiCiz();
    await userEvent.click(await screen.findByRole('button', { name: 'Hesaplamaya başla' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sil ve yeni başlat' }));
    expect(await screen.findByRole('button', { name: 'Doçent' })).toBeInTheDocument();
    expect(screen.getByText('Devam etmek için gerekli: Kadro, Temel alan')).toBeInTheDocument();
    expect(screen.queryByText(/farklı bir kural seti sürümüyle/)).not.toBeInTheDocument();
    await waitFor(() => {
      const kayit = kayitOku();
      expect(kayit.faaliyetler).toEqual([]);
      expect(kayit.aday.kadro).toBeNull();
      expect(kayit.kuralSetiGuncellenme).toBe(kuralSetiJson.guncellenmeTarihi);
    });
  });
});

describe('SayiMetni', () => {
  it('118.5 değerini "118,5" olarak gösterir', () => {
    render(<SayiMetni deger={118.5} />);
    expect(screen.getByText('118,5')).toBeInTheDocument();
  });
});
