import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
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
    expect(screen.getAllByText(/Veriler yalnızca bu tarayıcıda/).length).toBeGreaterThan(0);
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

describe('Zorunlu tarihler', () => {
  async function tarihAdimina(kadroAdi) {
    await sihirbaziAc();
    await userEvent.click(screen.getByRole('radio', { name: kadroAdi }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });
  }

  it('PROFESOR için doçentlik tarihi girilmeden ilerlenmez', async () => {
    await tarihAdimina('Profesör');
    expect(screen.getByLabelText(/Doçentlik tarihi/)).toBeRequired();
    expect(ileri()).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Doçentlik tarihi/), { target: { value: '2019-03-01' } });
    expect(ileri()).toBeEnabled();
  });

  it('DR_OGR_YENIDEN için son atama tarihi girilmeden ilerlenmez', async () => {
    await tarihAdimina('Dr. Öğretim Üyesi (yeniden atama)');
    expect(screen.getByLabelText(/Son atama tarihi/)).toBeRequired();
    expect(ileri()).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Son atama tarihi/), { target: { value: '2022-09-01' } });
    expect(ileri()).toBeEnabled();
  });
});

describe('Kural seti sürüm uyarısı', () => {
  const UYARI = /farklı bir kural seti sürümüyle oluşturulmuş/;
  const depola = (damga) =>
    localStorage.setItem(
      'akademik-puan-kayit',
      JSON.stringify({
        surum: 1,
        kuralSetiGuncellenme: damga,
        aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' },
        faaliyetler: [],
      }),
    );
  const damga = () => JSON.parse(localStorage.getItem('akademik-puan-kayit')).kuralSetiGuncellenme;

  it('kayıtlı damga güncel sürümden farklıysa açılışta uyarır; kapatınca damga yenilenir', async () => {
    depola('2020-01-01T00:00:00.000Z');
    const ilk = ciz();
    expect(await screen.findByText(UYARI)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(UYARI)).not.toBeInTheDocument();
    await waitFor(() => expect(damga()).toBe(kuralSetiJson.guncellenmeTarihi));

    ilk.unmount();
    ciz();
    await screen.findByRole('radio', { name: 'Doçent' });
    expect(screen.queryByText(UYARI)).not.toBeInTheDocument();
  });

  it('bir sonraki düzenleme uyarıyı kaldırır ve damgayı yeniler', async () => {
    depola('2020-01-01T00:00:00.000Z');
    ciz();
    expect(await screen.findByText(UYARI)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Mimarlık, Sosyal, Beşeri, İdari ve Sağlık Bilimleri' }));
    expect(screen.queryByText(UYARI)).not.toBeInTheDocument();
    await waitFor(() => expect(damga()).toBe(kuralSetiJson.guncellenmeTarihi));
  });

  it('damga güncel sürümle aynıysa ya da hiç yoksa uyarmaz', async () => {
    depola(kuralSetiJson.guncellenmeTarihi);
    const ilk = ciz();
    await screen.findByRole('radio', { name: 'Doçent' });
    expect(screen.queryByText(UYARI)).not.toBeInTheDocument();
    ilk.unmount();
    depola(null);
    ciz();
    await screen.findByRole('radio', { name: 'Doçent' });
    expect(screen.queryByText(UYARI)).not.toBeInTheDocument();
  });

  it('JSON yüklemeden gelen uyarı tek bir uyarı olarak görünür', async () => {
    ciz();
    await screen.findByRole('radio', { name: 'Doçent' });
    const dosya = new File(
      [JSON.stringify({ surum: 1, kuralSetiGuncellenme: '2020-01-01T00:00:00.000Z', aday: { kadro: 'DOCENT' }, faaliyetler: [] })],
      'k.json',
      { type: 'application/json' },
    );
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya);
    expect(await screen.findAllByText(UYARI)).toHaveLength(1);
  });
});

describe('Verileri temizle', () => {
  it('onay sorar; onaylanınca veriler silinir ve 1. adıma dönülür', async () => {
    await sihirbaziAc();
    await userEvent.click(screen.getByRole('radio', { name: 'Doçent' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });

    await userEvent.click(screen.getByRole('button', { name: 'Verileri temizle' }));
    const kutu = await screen.findByRole('dialog');
    expect(kutu).toHaveTextContent('JSON indirmediyseniz girdiğiniz veriler silinir.');
    await userEvent.click(within(kutu).getByRole('button', { name: 'Vazgeç' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText(/Doktora tarihi/)).toHaveValue('2015-06-01');

    await userEvent.click(screen.getByRole('button', { name: 'Verileri temizle' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Temizle' }));

    expect(await screen.findByRole('radio', { name: 'Doçent' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mühendislik' })).not.toBeChecked();
    expect(ileri()).toBeDisabled();
    await waitFor(() => expect(JSON.parse(localStorage.getItem('akademik-puan-kayit')).aday.kadro).toBeNull());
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
