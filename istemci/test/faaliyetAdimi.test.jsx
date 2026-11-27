import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from '../src/App.jsx';
import { ilerlemeYuzdesi, onayTipiMi } from '../src/bilesenler/KosulIlerleme.jsx';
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
const arama = () => screen.getByRole('combobox', { name: /Faaliyet ara/ });

const KAYIT_ANAHTARI = 'akademik-puan-kayit';

/** Kayıtlı Doçent / MUH / doktora tarihli bir kaydı localStorage'a yazar. */
function kayitHazirla(faaliyetler = []) {
  localStorage.setItem(
    KAYIT_ANAHTARI,
    JSON.stringify({
      surum: 1,
      kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi,
      aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' },
      faaliyetler,
    }),
  );
}

/** Önceden kayıtlı Doçent / MUH / doktora tarihiyle 3. adıma (Faaliyetler) gelir. */
async function faaliyetAdiminaGel(faaliyetler = []) {
  kayitHazirla(faaliyetler);
  ciz();
  await screen.findByRole('button', { name: 'Doçent' });
  await userEvent.click(ileri());
  await userEvent.click(ileri());
  await screen.findByRole('combobox', { name: /Faaliyet ara/ });
}

/** Kategori çipine tıklayıp listeden türü seçer. */
async function turSec(kategoriKodu, kod) {
  const tur = new RegExp(`^${kod}\\b`);
  // Seçili kategori çipine tekrar tıklamak listeyi kapatır; yalnızca liste kapalıyken tıklanır.
  if (!screen.queryByRole('button', { name: tur })) {
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${kategoriKodu} —`) }));
  }
  await userEvent.click(screen.getByRole('button', { name: tur }));
}

const kaydet = () => userEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
const tablo = () => screen.getByRole('table', { name: 'Eklenen faaliyetler' });
const ozet = () => screen.getByRole('region', { name: 'Canlı özet' });

async function makaleEkle(baslik = 'Örnek makale') {
  await turSec('A', 'A-1a');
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

    await turSec('A', 'A-1a');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Tarihli makale');
    await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'yuzde10');
    fireEvent.change(screen.getByLabelText('Tarih'), { target: { value: '2022-05-01' } });
    await kaydet();
    const tarihli = within(tablo()).getByRole('row', { name: /Tarihli makale/ });
    expect(within(tarihli).queryByText(TARIHSIZ)).not.toBeInTheDocument();
  });

  it('formda tarih alanının altında ipucu görünür', async () => {
    await faaliyetAdiminaGel();
    await turSec('A', 'A-1a');
    expect(screen.getByText('Tarih girilmezse tarih sınırlı koşullarda sayılmaz')).toBeInTheDocument();
  });
});

describe('Faaliyet adımı', () => {
  it('adımları tıklayarak 3. adıma gelinir ve tür seçilince form açılır', async () => {
    ciz();
    await userEvent.click(await screen.findByRole('button', { name: 'Doçent' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mühendislik' }));
    await userEvent.click(ileri());
    fireEvent.change(screen.getByLabelText(/Doktora tarihi/), { target: { value: '2015-06-01' } });
    await userEvent.click(ileri());
    await turSec('A', 'A-1a');
    expect(screen.getByRole('dialog', { name: /Faaliyet ekle: A-1a/ })).toBeInTheDocument();
  });

  it('A-1a yuzde10 tek yazar eklenince listeye girer ve tavan sonrası puan 90 görünür', async () => {
    await faaliyetAdiminaGel();
    await makaleEkle('Örnek makale');

    const satir = within(tablo()).getByRole('row', { name: /Örnek makale/ });
    expect(within(satir).getByText('A-1a')).toBeInTheDocument();
    expect(within(satir).getByText('90')).toBeInTheDocument();
  });

  it('seçeneğe göre puan önizlemesi gösterilir (Q1 = 60)', async () => {
    await faaliyetAdiminaGel();
    await turSec('A', 'A-1a');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Q1 makale');
    await userEvent.selectOptions(screen.getByLabelText(/Seçenek/), 'Q1');
    expect(screen.getByTestId('puan-onizleme')).toHaveTextContent('60');
  });

  it('yazar sırası yazar sayısından büyükse kaydetmeyi engeller', async () => {
    await faaliyetAdiminaGel();
    await turSec('A', 'A-1a');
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
    await turSec('A', 'A-1a');
    await kaydet();
    expect(screen.getAllByText('Bu alan zorunludur').length).toBeGreaterThan(0);
  });

  it('G-1 için 60 atıf girilince tabloda 130 ve tavan notu görünür', async () => {
    await faaliyetAdiminaGel();
    await turSec('G', 'G-1');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Atıflar');
    fireEvent.change(screen.getByLabelText(/Miktar \(adet\)/), { target: { value: '60' } });
    await kaydet();

    const satir = within(tablo()).getByRole('row', { name: /^G-1\s*Atıflar/ });
    expect(within(satir).getByText('130')).toBeInTheDocument();
    const not = within(satir).getByTestId('tavan-notu');
    expect(not).toHaveTextContent(/^ⓘ Tavan: \S+ → 130$/);
    expect(not).toHaveAttribute('aria-label', expect.stringMatching(/geçemez/));
    expect(not).toHaveAttribute('tabindex', '0');
  });

  it('dar ekranda faaliyetler tablo yerine yığılmış liste olarak görünür', async () => {
    vi.stubGlobal('matchMedia', (q) => ({
      matches: q.includes('max-width:599'),
      media: q,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }));
    await faaliyetAdiminaGel();
    await turSec('G', 'G-1');
    await userEvent.type(screen.getByLabelText(/Başlık/), 'Atıflar');
    fireEvent.change(screen.getByLabelText(/Miktar \(adet\)/), { target: { value: '60' } });
    await kaydet();

    expect(screen.queryByRole('table', { name: 'Eklenen faaliyetler' })).not.toBeInTheDocument();
    const liste = screen.getByRole('region', { name: 'Eklenen faaliyetler' });
    const oge = within(liste).getByText('Atıflar').closest('li');
    expect(within(oge).getByText('130')).toBeInTheDocument();
    expect(within(oge).getByTestId('tavan-notu')).toHaveTextContent(/Tavan: \S+ → 130/);
    expect(within(oge).getByRole('button', { name: 'Düzenle: Atıflar' })).toBeInTheDocument();
    expect(within(oge).getByRole('button', { name: 'Sil: Atıflar' })).toBeInTheDocument();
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
    await turSec('A', 'A-1a');
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(arama()).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Eklenen faaliyetler' })).not.toBeInTheDocument();
    expect(screen.getByText('Henüz faaliyet eklemediniz')).toBeInTheDocument();
  });
});

describe('Faaliyet seçici', () => {
  const secenek = (kod) => screen.getByRole('option', { name: new RegExp(`^${kod}\\b`) });

  it('kod ile arama eşleşen türü gösterir, diğerlerini gizler', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'G-1');
    expect(secenek('G-1')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^A-1a\b/ })).not.toBeInTheDocument();
  });

  it('Autocomplete ile tür seçilince form açılır', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'G-1');
    await userEvent.click(secenek('G-1'));
    expect(screen.getByRole('dialog', { name: /Faaliyet ekle: G-1/ })).toBeInTheDocument();
  });

  it('ad ile arama çalışır; başlıca eser olabilecek türlerde ★ bulunur', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'atıf');
    expect(within(secenek('G-1')).queryByLabelText('Başlıca eser olabilir')).not.toBeInTheDocument();

    await userEvent.clear(arama());
    await userEvent.type(arama(), 'A-1a');
    expect(within(secenek('A-1a')).getByLabelText('Başlıca eser olabilir')).toBeInTheDocument();
  });

  it('★ kadro ve temel alana göre süzülür: Doçent / Mühendislikte A-3a başlıca eser olamaz', async () => {
    await faaliyetAdiminaGel();
    await userEvent.type(arama(), 'A-3a');
    expect(within(secenek('A-3a')).queryByLabelText('Başlıca eser olabilir')).not.toBeInTheDocument();
  });

  it('kategori çipi listeyi süzer; ★ listede de görünür', async () => {
    await faaliyetAdiminaGel();
    expect(screen.queryByRole('button', { name: /^A-1a\b/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^A —/ }));
    const makale = screen.getByRole('button', { name: /^A-1a\b/ });
    expect(within(makale).getByLabelText('Başlıca eser olabilir')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^G-1\b/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^G —/ }));
    expect(screen.getByRole('button', { name: /^G-1\b/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^A-1a\b/ })).not.toBeInTheDocument();
  });
});

describe('Silme ve geri al', () => {
  it('silinen faaliyet "Geri al" ile aynı kimlik ve sırayla döner', async () => {
    const bir = { id: 'bir', kod: 'G-1', baslik: 'Birinci', miktar: 3, tarih: '2022-01-01' };
    const iki = { id: 'iki', kod: 'G-1', baslik: 'İkinci', miktar: 4, tarih: '2022-01-01' };
    await faaliyetAdiminaGel([bir, iki]);

    await userEvent.click(screen.getByRole('button', { name: 'Sil: Birinci' }));
    expect(screen.queryByText('Birinci')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Geri al' }));

    const satirlar = within(tablo()).getAllByRole('row').map((r) => r.textContent);
    expect(satirlar.findIndex((m) => m.includes('Birinci'))).toBeLessThan(
      satirlar.findIndex((m) => m.includes('İkinci')),
    );
    expect(JSON.parse(localStorage.getItem(KAYIT_ANAHTARI)).faaliyetler.map((f) => f.id)).toEqual(['bir', 'iki']);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Geri al' })).not.toBeInTheDocument());
  });

  it('faaliyetler kategori başlığı ve kategori toplamıyla gruplanır', async () => {
    await faaliyetAdiminaGel([{ id: 'a', kod: 'G-1', baslik: 'Atıflar', miktar: 3, tarih: '2022-01-01' }]);
    expect(within(tablo()).getByText(/^G — /)).toBeInTheDocument();
    expect(within(tablo()).getByText(/Kategori toplamı: \d/)).toBeInTheDocument();
  });
});

describe('Canlı özet', () => {
  const satirlar = () => within(ozet()).queryAllByTestId('kosul-ilerleme');

  async function dilPuanliKayit() {
    kayitHazirla();
    const kayit = JSON.parse(localStorage.getItem(KAYIT_ANAHTARI));
    kayit.aday.beyanlar = { DERS_VEYA_TEZ: true, DIL_PUANI: 72 };
    localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(kayit));
    ciz();
    await screen.findByRole('button', { name: 'Doçent' });
    await userEvent.click(ileri());
    await userEvent.click(ileri());
    await screen.findByRole('combobox', { name: /Faaliyet ara/ });
  }

  it('"Sadece eksikler" sağlanan koşulları gizler', async () => {
    await dilPuanliKayit();
    const oncesi = satirlar();
    const saglanan = oncesi.filter((s) => within(s).queryByLabelText('Sağlandı'));
    expect(saglanan.length).toBeGreaterThan(0);
    expect(saglanan.length).toBeLessThan(oncesi.length);

    await userEvent.click(within(ozet()).getByRole('checkbox', { name: 'Sadece eksikler' }));
    const kalan = satirlar();
    expect(kalan.length).toBe(oncesi.length - saglanan.length);
    for (const satir of kalan) expect(within(satir).getByLabelText('Sağlanmadı')).toBeInTheDocument();
  });

  it('onay tipi beyan ✓/✗ çipiyle, sayısal beyan ilerleme çubuğuyla gösterilir', async () => {
    await dilPuanliKayit();
    expect(within(ozet()).getAllByTestId('onay-cipi').length).toBeGreaterThan(0);
    expect(within(ozet()).getAllByRole('progressbar').length).toBeGreaterThan(0);
    for (const cip of within(ozet()).getAllByTestId('onay-cipi')) {
      expect(cip.textContent).toMatch(/^[✓✗]/);
      expect(cip.closest('[data-testid="kosul-ilerleme"]')).not.toContainElement(
        within(cip.closest('[data-testid="kosul-ilerleme"]')).queryByRole('progressbar'),
      );
    }
  });

  it('form kapanınca odak arama kutusuna döner', async () => {
    await faaliyetAdiminaGel();
    await turSec('A', 'A-1a');
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    await waitFor(() => expect(arama()).toHaveFocus());
  });

  it('mobilde özet "Toplam X · n/m koşul" çubuğu olarak açılır', async () => {
    vi.stubGlobal('matchMedia', (q) => ({
      matches: q.includes('max-width:899'),
      media: q,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }));
    await faaliyetAdiminaGel();
    const cubuk = screen.getByRole('button', { name: /^Toplam 0 · \d+\/\d+ koşul$/ });
    expect(screen.queryByTestId('genel-toplam')).not.toBeInTheDocument();
    await userEvent.click(cubuk);
    expect(await screen.findByTestId('genel-toplam')).toHaveTextContent('0');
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
    expect(screen.queryByRole('combobox', { name: /Faaliyet ara/ })).not.toBeInTheDocument();
  });

  it('gezinme durumundaki uyarı bir kez okunur ve temizlenir', async () => {
    ciz({ pathname: '/hesapla', state: { uyari: 'Sürüm farkı uyarısı' } });
    expect(await screen.findByText('Sürüm farkı uyarısı')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('konum-durumu')).toHaveTextContent('null'));
    expect(screen.getByText('Sürüm farkı uyarısı')).toBeInTheDocument();
  });

  it('JSON yükleme hatası görünür', async () => {
    ciz();
    await screen.findByRole('button', { name: 'Doçent' });
    await userEvent.upload(screen.getByTestId('json-dosyasi'), dosya('{bozuk'));
    expect(await screen.findByText('Dosya okunamadı')).toBeInTheDocument();
  });
});

describe('İlerleme yüzdesi', () => {
  it('mevcut / gerekli oranını 0-100 arasında hesaplar', () => {
    expect(ilerlemeYuzdesi(50, 200)).toBe(25);
    expect(ilerlemeYuzdesi(300, 200)).toBe(100);
    expect(ilerlemeYuzdesi(0, 200)).toBe(0);
    expect(ilerlemeYuzdesi(0, 0, true)).toBe(100);
    expect(ilerlemeYuzdesi(0, 0, false)).toBe(0);
  });

  it('onay tipi koşulu gerçek sonuçlardan ayırt eder', () => {
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'ARGE_PROJESI', deger: true } })).toBe(true);
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'ARGE_PROJESI' } })).toBe(true);
    expect(onayTipiMi({ gerekli: 1, altSonuclar: [{}], detay: {} })).toBe(true);
    expect(onayTipiMi({ gerekli: 65, detay: { beyanKodu: 'DIL_PUANI', deger: 72 } })).toBe(false);
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'POSTDOK_AY', deger: 3 } })).toBe(false);
    expect(onayTipiMi({ gerekli: 1, detay: {} })).toBe(false);
  });
});

describe('Kural setinde olmayan faaliyetler', () => {
  const faaliyet = (id, kod) => ({
    id, kod, baslik: `Kayıt ${id}`, secenek: null, tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1,
    baslicaEser: false, ozellikler: {},
  });

  it('uyarı gösterir, "Bunları kaldır" yalnızca geçersizleri siler; boş kod geçersiz sayılmaz', async () => {
    await faaliyetAdiminaGel([faaliyet('1', 'A-1a'), faaliyet('2', 'ESKI-1'), faaliyet('3', 'ESKI-2'), faaliyet('4', '')]);
    expect(
      screen.getByText('Kural setinde artık bulunmayan 2 faaliyet var. Bunlar hesaplamaya katılmaz.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Bunları kaldır' }));
    expect(screen.queryByText(/Kural setinde artık bulunmayan/)).not.toBeInTheDocument();
    const kayit = JSON.parse(localStorage.getItem(KAYIT_ANAHTARI));
    expect(kayit.faaliyetler.map((x) => x.id)).toEqual(['1', '4']);
  });

  it('geçersiz kod yoksa uyarı görünmez', async () => {
    await faaliyetAdiminaGel([faaliyet('1', 'A-1a')]);
    expect(screen.queryByText(/Kural setinde artık bulunmayan/)).not.toBeInTheDocument();
  });

  it('bilinmeyen kod hesabı çökertmez, sayfa görünür kalır', async () => {
    await faaliyetAdiminaGel([faaliyet('1', 'ESKI-1')]);
    expect(arama()).toBeInTheDocument();
    expect(screen.queryByText(/Kural seti geçersiz/)).not.toBeInTheDocument();
  });
});
