import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { KuralSeti } from '@akademik-puan/hesaplama';
import App from '../src/App.jsx';
import { useHesap } from '../src/hesap/useHesap.js';
import { baslangicDurumu } from '../src/kayit/useYerelKayit.js';
import { kuralSeti as kuralSetiJson } from './yardimcilar/kuralSeti.js';

const GELECEK = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
}

function ciz(yol = '/hesapla') {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={[yol]} future={GELECEK}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const ileri = () => screen.getByRole('button', { name: 'İleri' });

async function sihirbaziAc(yol) {
  ciz(yol);
  await screen.findByText('Kadro ve alan', { selector: '.MuiStepLabel-label' });
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Hesap sihirbazı', () => {
  it('/hesapla sihirbazı açar, dört adımı ve üst çubuğu gösterir', async () => {
    await sihirbaziAc();
    for (const ad of ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç']) {
      expect(screen.getByText(ad, { selector: '.MuiStepLabel-label' })).toBeInTheDocument();
    }
    expect(screen.getByText(/Veriler yalnızca bu tarayıcıda/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON indir' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON yükle' })).toBeInTheDocument();
  });

  it('kadro ve alan seçilmeden "İleri" pasiftir', async () => {
    await sihirbaziAc();
    expect(ileri()).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Doçent' }));
    expect(ileri()).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    expect(ileri()).toBeEnabled();
  });

  it('doçent + MUH seçilince 2. adımda DIL_PUANI alanı görünür; doktora tarihi olmadan ilerlenmez', async () => {
    await sihirbaziAc();
    await userEvent.click(screen.getByRole('radio', { name: 'Doçent' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());

    expect(screen.getByLabelText(/Merkezi yabancı dil sınavından/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Doçentlik tarihi/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Son atama tarihi/)).not.toBeInTheDocument();
    expect(ileri()).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });
    expect(ileri()).toBeEnabled();
  });

  it('PROFESOR seçilince doçentlik tarihi alanı görünür', async () => {
    await sihirbaziAc();
    await userEvent.click(screen.getByRole('radio', { name: 'Profesör' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    expect(screen.getByLabelText(/Doçentlik tarihi/)).toBeInTheDocument();
  });

  it('DR_OGR_YENIDEN için son atama tarihi, yardım metni ve ATAMA_YIL alanı görünür', async () => {
    await sihirbaziAc();
    await userEvent.click(screen.getByRole('radio', { name: 'Dr. Öğretim Üyesi (yeniden atama)' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    expect(screen.getByLabelText(/Son atama tarihi/)).toBeInTheDocument();
    expect(screen.getByText('Madde 8 yalnız bu tarihten sonraki faaliyetleri sayar')).toBeInTheDocument();
    expect(screen.getByLabelText('Son atamadan bu yana yıl')).toBeInTheDocument();
  });

  it('girilen değerler sayfa yeniden açılınca korunur', async () => {
    const ilk = ciz();
    await screen.findByRole('radio', { name: 'Doçent' });
    await userEvent.click(screen.getByRole('radio', { name: 'Doçent' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });
    fireEvent.change(screen.getByLabelText(/Merkezi yabancı dil sınavından/), { target: { value: '72' } });
    ilk.unmount();

    ciz();
    expect(await screen.findByRole('radio', { name: 'Doçent' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mühendislik' })).toBeChecked();
    await userEvent.click(ileri());
    expect(screen.getByLabelText(/Doktora tarihi/)).toHaveValue('2015-06-01');
    expect(screen.getByLabelText(/Merkezi yabancı dil sınavından/)).toHaveValue(72);
  });

  it('Geri düğmesi önceki adıma döner', async () => {
    await sihirbaziAc();
    expect(screen.getByRole('button', { name: 'Geri' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Doçent' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    await userEvent.click(screen.getByRole('button', { name: 'Geri' }));
    expect(screen.getByRole('radio', { name: 'Doçent' })).toBeChecked();
  });
});

describe('JSON yükle', () => {
  const dosya = (icerik) => new File([icerik], 'kayit.json', { type: 'application/json' });
  const kayit = (guncellenme) =>
    JSON.stringify({
      surum: 1,
      kuralSetiGuncellenme: guncellenme,
      aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' },
      faaliyetler: [],
    });

  it('Başlangıçtan yüklenen dosya /hesapla sayfasına taşır, sürüm farkında uyarı gösterir', async () => {
    ciz('/');
    await screen.findByRole('button', { name: 'Hesaplamaya başla' });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya(kayit('2020-01-01T00:00:00.000Z')));

    expect(await screen.findByRole('radio', { name: 'Doçent' })).toBeChecked();
    expect(screen.getByText(/farklı bir kural seti sürümüyle oluşturulmuş/)).toBeInTheDocument();
  });

  it('sürüm aynıysa uyarı göstermez', async () => {
    ciz('/');
    await screen.findByRole('button', { name: 'Hesaplamaya başla' });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya(kayit(kuralSetiJson.guncellenmeTarihi)));

    expect(await screen.findByRole('radio', { name: 'Doçent' })).toBeChecked();
    expect(screen.queryByText(/farklı bir kural seti sürümüyle/)).not.toBeInTheDocument();
  });

  it('bozuk dosyada "Dosya okunamadı" gösterir ve sayfada kalır', async () => {
    ciz('/');
    await screen.findByRole('button', { name: 'Hesaplamaya başla' });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya('{bozuk'));

    expect(await screen.findByText('Dosya okunamadı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hesaplamaya başla' })).toBeInTheDocument();
  });
});

describe('useHesap', () => {
  const ks = KuralSeti.jsondanOlustur(kuralSetiJson);
  const durum = (aday) => ({ ...baslangicDurumu(), aday: { ...baslangicDurumu().aday, ...aday } });

  it('kadro ya da alan yoksa rapor null', () => {
    const { result } = renderHook(() => useHesap(ks, durum({ kadro: 'DOCENT' })));
    expect(result.current).toEqual({ rapor: null, hata: null });
  });

  it('boş faaliyetle her koşulu mevcut: 0 ile döndürür', () => {
    const { result } = renderHook(() => useHesap(ks, durum({ kadro: 'DOCENT', temelAlan: 'MUH' })));
    const { rapor, hata } = result.current;
    expect(hata).toBeNull();
    expect(rapor.kosulSonuclari.length).toBeGreaterThan(0);
    expect(rapor.kosulSonuclari.every((s) => s.mevcut === 0)).toBe(true);
    expect(rapor.genelToplam).toBe(0);
  });

  it('motor hata fırlatırsa mesajı hata olarak döner', () => {
    const { result } = renderHook(() =>
      useHesap(ks, durum({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: 'bozuk-tarih' })),
    );
    expect(result.current.rapor).toBeNull();
    expect(typeof result.current.hata).toBe('string');
    expect(result.current.hata.length).toBeGreaterThan(0);
  });
});
