import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from '../src/App.jsx';
import { kuralSeti as kuralSetiJson } from './yardimcilar/kuralSeti.js';

const GELECEK = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
}

function KonumIzi() {
  const konum = useLocation();
  return <output data-testid="konum-durumu">{JSON.stringify(konum.state)}</output>;
}

function ciz(giris = '/hesapla') {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={[giris]} future={GELECEK}>
        <App />
        <KonumIzi />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const ileri = () => screen.getByRole('button', { name: 'İleri' });
const arama = () => screen.getByRole('searchbox', { name: /Faaliyet ara/ });

/** Doçent + MUH seçip doktora tarihini girerek 3. adıma (Faaliyetler) gelir. */
async function faaliyetAdiminaGel() {
  ciz();
  await userEvent.click(await screen.findByRole('button', { name: 'Doçent' }));
  await userEvent.click(screen.getByRole('button', { name: 'Mühendislik' }));
  await userEvent.click(ileri());
  fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });
  await userEvent.click(ileri());
  await screen.findByRole('searchbox', { name: /Faaliyet ara/ });
}

async function turSec(kategoriBasligi, kod) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${kategoriBasligi}`) }));
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${kod}\\b`) }));
}

const kaydet = () => userEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
const tablo = () => screen.getByRole('table', { name: 'Eklenen faaliyetler' });
const ozet = () => screen.getByRole('region', { name: 'Canlı özet' });

async function makaleEkle(baslik = 'Örnek makale') {
  await turSec('A —', 'A-1a');
  await userEvent.type(screen.getByLabelText(/Başlık/), baslik);
  await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'yuzde10');
  await kaydet();
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSetiJson)));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Tarihsiz faaliyet', () => {
  const TARIHSIZ = 'Tarih girilmedi — tarih sınırlı koşullarda sayılmaz';

  it('tarihsiz satırda uyarı görünür, tarihli satırda görünmez', async () => {
    await faaliyetAdiminaGel();
    await makaleEkle('Tarihsiz makale');
    const satir = within(tablo()).getByRole('row', { name: /Tarihsiz makale/ });
    expect(within(satir).getByText(TARIHSIZ)).toBeInTheDocument();

    await turSec('A —', 'A-1a');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Tarihli makale');
    await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'yuzde10');
    fireEvent.change(screen.getByLabelText('Tarih'), { target: { value: '2022-05-01' } });
    await kaydet();
    const tarihli = within(tablo()).getByRole('row', { name: /Tarihli makale/ });
    expect(within(tarihli).queryByText(TARIHSIZ)).not.toBeInTheDocument();
  });

  it('formda tarih alanının altında ipucu görünür', async () => {
    await faaliyetAdiminaGel();
    await turSec('A —', 'A-1a');
    expect(screen.getByText('Tarih girilmezse tarih sınırlı koşullarda sayılmaz')).toBeInTheDocument();
  });
});

describe('Faaliyet adımı', () => {
  it('A-1a yuzde10 tek yazar eklenince listeye girer ve tavan sonrası puan 90 görünür', async () => {
    await faaliyetAdiminaGel();
    await makaleEkle('Örnek makale');

    const satir = within(tablo()).getByRole('row', { name: /Örnek makale/ });
    expect(within(satir).getByText('A-1a')).toBeInTheDocument();
    expect(within(satir).getByText('90')).toBeInTheDocument();
  });

  it('seçeneğe göre puan önizlemesi gösterilir (Q1 = 60)', async () => {
    await faaliyetAdiminaGel();
    await turSec('A —', 'A-1a');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Q1 makale');
    await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'Q1');
    expect(screen.getByTestId('puan-onizleme')).toHaveTextContent('60');
  });

  it('yazar sırası yazar sayısından büyükse kaydetmeyi engeller', async () => {
    await faaliyetAdiminaGel();
    await turSec('A —', 'A-1a');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Hatalı');
    await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'yuzde10');
    fireEvent.change(screen.getByLabelText(/Yazar sayısı/), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/Yazar sıranız/), { target: { value: '3' } });
    await kaydet();

    expect(screen.getByText('Sıranız yazar sayısından büyük olamaz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Eklenen faaliyetler' })).not.toBeInTheDocument();
  });

  it('zorunlu alan boşsa hata alanın altında görünür', async () => {
    await faaliyetAdiminaGel();
    await turSec('A —', 'A-1a');
    await kaydet();
    expect(screen.getAllByText('Bu alan zorunludur').length).toBeGreaterThan(0);
  });

  it('G-1 için 60 atıf girilince tabloda 130 ve tavan notu görünür', async () => {
    await faaliyetAdiminaGel();
    await turSec('G —', 'G-1');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Atıflar');
    fireEvent.change(screen.getByLabelText(/Miktar \(adet\)/), { target: { value: '60' } });
    await kaydet();

    const satir = within(tablo()).getByRole('row', { name: /Atıflar/ });
    expect(within(satir).getByText('130')).toBeInTheDocument();
    expect(within(satir).getByTestId('tavan-notu')).toHaveTextContent(/geçemez/);
  });

  it('canlı özet faaliyet eklenince güncellenir', async () => {
    await faaliyetAdiminaGel();
    expect(within(ozet()).getByTestId('genel-toplam')).toHaveTextContent('0');
    expect(within(ozet()).getAllByText(/\d+(,\d+)? \/ \d+(,\d+)?/).length).toBeGreaterThan(0);
    await makaleEkle();
    expect(within(ozet()).getByTestId('genel-toplam')).toHaveTextContent('90');
  });

  it('düzenleme ve silme çalışır', async () => {
    await faaliyetAdiminaGel();
    await makaleEkle('İlk başlık');

    await userEvent.click(screen.getByRole('button', { name: 'Düzenle: İlk başlık' }));
    const baslik = screen.getByLabelText(/Başlık/);
    expect(baslik).toHaveValue('İlk başlık');
    await userEvent.clear(baslik);
    await userEvent.type(baslik, 'Yeni başlık');
    await kaydet();
    expect(within(tablo()).getByText('Yeni başlık')).toBeInTheDocument();
    expect(within(tablo()).queryByText('İlk başlık')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Sil: Yeni başlık' }));
    expect(screen.queryByRole('table', { name: 'Eklenen faaliyetler' })).not.toBeInTheDocument();
    expect(within(ozet()).getByTestId('genel-toplam')).toHaveTextContent('0');
  });

  it('vazgeç formu kapatır ve kayıt eklemez', async () => {
    await faaliyetAdiminaGel();
    await turSec('A —', 'A-1a');
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(arama()).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Eklenen faaliyetler' })).not.toBeInTheDocument();
  });
});

describe('Kategori ağacı', () => {
  it('kod ile arama eşleşen türü gösterir, diğerlerini gizler', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'G-1');
    expect(screen.getByRole('button', { name: /^G-1\b/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^A-1a\b/ })).not.toBeInTheDocument();
  });

  it('ad ile arama çalışır; başlıca eser olabilecek türlerde ★ bulunur', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'atıf');
    const atif = screen.getByRole('button', { name: /^G-1\b/ });
    expect(within(atif).queryByLabelText('Başlıca eser olabilir')).not.toBeInTheDocument();

    await userEvent.clear(arama());
    await userEvent.type(arama(), 'A-1a');
    const makale = screen.getByRole('button', { name: /^A-1a\b/ });
    expect(within(makale).getByLabelText('Başlıca eser olabilir')).toBeInTheDocument();
  });

  it('★ kadro ve temel alana göre süzülür: Doçent / Mühendislikte A-3a başlıca eser olamaz', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'A-3a');
    const tur = screen.getByRole('button', { name: /^A-3a\b/ });
    expect(within(tur).queryByLabelText('Başlıca eser olabilir')).not.toBeInTheDocument();
  });
});

describe('Kural setinde olmayan türdeki faaliyet', () => {
  const MESAJ = 'Bu tür artık kural setinde yok; silebilirsiniz';

  async function eskiKayitla() {
    localStorage.setItem(
      'akademik-puan-kayit',
      JSON.stringify({
        surum: 1,
        kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi,
        aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' },
        faaliyetler: [
          { id: 'eski', kod: 'Z-9', baslik: 'Eski tür', tarih: '2022-01-01' },
          { id: 'yeni', kod: 'G-1', baslik: 'Güncel tür', miktar: 3, tarih: '2022-01-01' },
        ],
      }),
    );
    ciz();
    await screen.findByRole('button', { name: 'Doçent' });
    await userEvent.click(ileri());
    await userEvent.click(ileri());
    await screen.findByRole('table', { name: 'Eklenen faaliyetler' });
  }

  it('Düzenle pasiftir ve gerekçesi görünür; Sil çalışır, bilinen türde Düzenle açıktır', async () => {
    await eskiKayitla();
    const duzenle = screen.getByRole('button', { name: 'Düzenle: Eski tür' });
    expect(duzenle).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Düzenle: Güncel tür' })).toBeEnabled();

    await userEvent.hover(screen.getByLabelText(MESAJ));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(MESAJ);

    await userEvent.click(screen.getByRole('button', { name: 'Sil: Eski tür' }));
    expect(screen.queryByText('Eski tür')).not.toBeInTheDocument();
  });
});

describe('Sihirbaz ek davranışları', () => {
  const dosya = (icerik) => new File([icerik], 'kayit.json', { type: 'application/json' });

  it('JSON yüklenince adım, ilk eksik gereksinimin adımına çekilir', async () => {
    await faaliyetAdiminaGel();
    const eksik = JSON.stringify({
      surum: 1,
      kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi,
      aday: { kadro: 'DOCENT', temelAlan: 'MUH' },
      faaliyetler: [],
    });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya(eksik));

    expect(await screen.findByLabelText(/Doktora tarihi/)).toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: /Faaliyet ara/ })).not.toBeInTheDocument();
  });

  it('gezinme durumundaki uyarı bir kez okunur ve temizlenir', async () => {
    ciz({ pathname: '/hesapla', state: { uyari: 'Sürüm farkı uyarısı' } });
    expect(await screen.findByText('Sürüm farkı uyarısı')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('konum-durumu')).toHaveTextContent('null'));
    expect(screen.getByText('Sürüm farkı uyarısı')).toBeInTheDocument();
  });

  it('JSON yükleme hatası üst çubuğun altında tam genişlikte görünür', async () => {
    ciz();
    await screen.findByRole('button', { name: 'Doçent' });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya('{bozuk'));
    const uyari = await screen.findByText('Dosya okunamadı');
    expect(uyari.closest('.MuiAlert-root')).toHaveStyle({ flexBasis: '100%' });
  });
});
