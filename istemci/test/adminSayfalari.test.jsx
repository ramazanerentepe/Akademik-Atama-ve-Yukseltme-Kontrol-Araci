import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import { adminOturumunuSifirla } from '../src/api/kancalar.js';
import { kuralSeti as seed } from './yardimcilar/kuralSeti.js';

const ANAHTAR = 'akademik-puan-admin';
const ayarlar = { v7_startTransition: true, v7_relativeSplatPath: true };

function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: durum, headers: { 'Content-Type': 'application/json' } }),
  );
}

/**
 * Sunucuyu taklit eder: GET kural setini verir; yazma uçları kayıtlı istekleri tutar ve ya `hata` ile
 * reddeder ya da değişikliği uygulayıp güncel kural setini döner.
 */
function sahteSunucu({ hata } = {}) {
  const durum = structuredClone(seed);
  const yazmalar = [];
  const fetchSahte = vi.fn((yol, secenek = {}) => {
    const method = secenek.method ?? 'GET';
    if (method === 'GET') return yanit(durum);
    const govde = JSON.parse(secenek.body);
    yazmalar.push({ yol, method, govde, yetki: secenek.headers?.Authorization });
    if (hata) return yanit(hata.govde, hata.durum ?? 400);
    const [, , , kaynak, id] = yol.split('/');
    if (kaynak === 'puan-secenekleri') {
      for (const t of durum.faaliyetTurleri) for (const s of t.secenekler) if (s.id === Number(id)) s.puan = govde.puan;
    } else if (kaynak === 'faaliyet-turleri') {
      const t = durum.faaliyetTurleri.find((x) => x.id === Number(id));
      if (govde.aktif !== undefined) t.aktif = govde.aktif;
      if (govde.yontemParametreleri) Object.assign(t.yontemParametreleri, structuredClone(govde.yontemParametreleri));
    } else if (kaynak === 'yazar-carpanlari') {
      durum.yazarCarpanlari = govde.map((s, i) => ({ id: i + 1, ...s }));
    } else if (kaynak === 'tavanlar') {
      Object.assign(durum.tavanlar.find((x) => x.id === Number(id)).parametreler, govde.parametreler);
    } else if (kaynak === 'kosullar') {
      const k = durum.kosullar.find((x) => x.id === Number(id));
      if (govde.parametreler) Object.assign(k.parametreler, govde.parametreler);
      if (govde.mesajSablonu !== undefined) k.mesajSablonu = govde.mesajSablonu;
    }
    return yanit(durum);
  });
  vi.stubGlobal('fetch', fetchSahte);
  return { yazmalar, fetchSahte };
}

function ciz(yol) {
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const gecersizKil = vi.spyOn(istemci, 'invalidateQueries');
  render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter initialEntries={[yol]} future={ayarlar}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { gecersizKil };
}

const turA1a = seed.faaliyetTurleri.find((t) => t.kod === 'A-1a');
const secenekA1a = turA1a.secenekler[0];
const puanAdi = `A-1a ${secenekA1a.etiket} puanı`;

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem(ANAHTAR, 'tok');
  adminOturumunuSifirla();
});
afterEach(() => vi.unstubAllGlobals());

describe('Puanlar sayfası', () => {
  it('bilgi notunu gösterir ve faaliyetleri kategoriye göre gruplar', async () => {
    sahteSunucu();
    ciz('/admin/puanlar');
    expect(await screen.findByText('Değişiklikler kaydedildiği anda geçerli olur')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'A · Uluslararası Çalışmalar' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: puanAdi })).toHaveValue('90');
  });

  it('puan hücresi Enter ile kaydedilir: doğru PATCH gider, tablo güncellenir, site sorgusu geçersiz kılınır', async () => {
    const { yazmalar } = sahteSunucu();
    const { gecersizKil } = ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '95,5{Enter}');

    await waitFor(() => expect(screen.getByRole('textbox', { name: puanAdi })).toHaveValue('95,5'));
    expect(yazmalar).toEqual([
      { yol: `/api/admin/puan-secenekleri/${secenekA1a.id}`, method: 'PATCH', govde: { puan: 95.5 }, yetki: 'Bearer tok' },
    ]);
    const anahtarlar = gecersizKil.mock.calls.map(([secim]) => JSON.stringify(secim.queryKey));
    expect(anahtarlar).toContain('["kural-seti"]');
    expect(anahtarlar).toContain('["admin-kural-seti"]');
    expect(await screen.findByText('Kaydedildi')).toBeInTheDocument();
  });

  it('başarısız kayıttan sonra Kaydedildi bildirimi çıkmaz', async () => {
    sahteSunucu({ hata: { durum: 400, govde: { hata: 'Geçersiz' } } });
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '95{Enter}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Kaydedildi')).not.toBeInTheDocument();
  });

  it('kayıt sürerken ikinci Enter aynı puanı yeniden göndermez', async () => {
    const { yazmalar, fetchSahte } = sahteSunucu();
    const gercek = fetchSahte.getMockImplementation();
    let birak;
    const bekle = new Promise((coz) => {
      birak = coz;
    });
    fetchSahte.mockImplementation(async (yol, secenek = {}) => {
      if ((secenek.method ?? 'GET') !== 'GET') await bekle;
      return gercek(yol, secenek);
    });
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '95{Enter}');
    fireEvent.keyDown(screen.getByRole('textbox', { name: puanAdi }), { key: 'Enter' });
    fireEvent.keyDown(screen.getByRole('textbox', { name: puanAdi }), { key: 'Enter' });
    birak();

    await waitFor(() => expect(screen.getByRole('textbox', { name: puanAdi })).toHaveValue('95'));
    expect(yazmalar).toHaveLength(1);
  });

  it('Escape değişikliği iptal eder ve istek atmaz', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '12{Escape}');
    expect(screen.getByRole('textbox', { name: puanAdi })).toHaveValue('90');
    expect(yazmalar).toHaveLength(0);
  });

  it('sunucu 400 dönerse gerekçe görünür ve hücre eski değere döner', async () => {
    sahteSunucu({ hata: { govde: { hata: 'En fazla iki ondalık basamak' } } });
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '91,333{Enter}');

    expect(await screen.findByText(/En fazla iki ondalık basamak/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('textbox', { name: puanAdi })).toHaveValue('90'));
  });

  it('odak kaybında değişen geçerli puan kaydedilir', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '88');
    await kullanici.tab();
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0].govde).toEqual({ puan: 88 });
  });

  it('kod ya da ada göre arama yapar', async () => {
    sahteSunucu();
    ciz('/admin/puanlar');
    await screen.findByRole('textbox', { name: puanAdi });
    await userEvent.setup().type(screen.getByLabelText('Kod ya da ad ile ara'), 'A-1a');
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /^B-1 / })).not.toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: puanAdi })).toBeInTheDocument();
  });

  it('aktif anahtarı türü pasifleştirir', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/puanlar');
    const anahtar = await screen.findByRole('switch', { name: 'A-1a aktif' });
    expect(anahtar).toBeChecked();
    await userEvent.setup().click(anahtar);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'A-1a aktif' })).not.toBeChecked());
    expect(yazmalar[0].govde).toEqual({ aktif: false });
    expect(yazmalar[0].yol).toBe(`/api/admin/faaliyet-turleri/${turA1a.id}`);
  });

  it('yöntem parametrelerinin sayısal alanları açılır panelde düzenlenir', async () => {
    const { yazmalar } = sahteSunucu();
    const tur = seed.faaliyetTurleri.find((t) => t.puanlamaYontemi === 'SECENEKLI' && t.yontemParametreleri.ikinciDanismanCarpani === 0.5);
    ciz('/admin/puanlar');
    const kullanici = userEvent.setup();
    await kullanici.click(await screen.findByRole('button', { name: `${tur.kod} parametreleri` }));
    const alan = await screen.findByRole('textbox', { name: `${tur.kod} ikinciDanismanCarpani` });
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,25');
    await kullanici.click(screen.getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0]).toMatchObject({
      yol: `/api/admin/faaliyet-turleri/${tur.id}`,
      govde: { yontemParametreleri: { ikinciDanismanCarpani: 0.25 } },
    });
  });
});

describe('Ek-1 sayfası', () => {
  it('satır ekler ve tüm tabloyu PUT eder', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/ek1');
    const kullanici = userEvent.setup();
    const son = seed.yazarCarpanlari[seed.yazarCarpanlari.length - 1];
    await screen.findByRole('textbox', { name: 'Satır 1 ilk isim' });
    const onceki = seed.yazarCarpanlari.length;
    await kullanici.click(screen.getByRole('button', { name: 'Satır ekle' }));
    const yeniMin = screen.getByRole('textbox', { name: `Satır ${onceki + 1} en az` });
    expect(yeniMin).toHaveValue(String(son.yazarSayisiMin + 1));
    const yeniIlk = screen.getByRole('textbox', { name: `Satır ${onceki + 1} ilk isim` });
    await kullanici.clear(yeniIlk);
    await kullanici.type(yeniIlk, '0,1');
    await kullanici.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(yazmalar).toHaveLength(1));
    const { yol, method, govde } = yazmalar[0];
    expect(yol).toBe('/api/admin/yazar-carpanlari');
    expect(method).toBe('PUT');
    expect(govde).toHaveLength(onceki + 1);
    expect(govde[0]).toEqual({ yazarSayisiMin: 1, yazarSayisiMax: 1, ilkIsim: 1, digerleri: null });
    expect(govde[onceki - 1]).toEqual({ yazarSayisiMin: son.yazarSayisiMin, yazarSayisiMax: son.yazarSayisiMin, ilkIsim: son.ilkIsim, digerleri: son.digerleri });
    expect(govde[onceki]).toMatchObject({ yazarSayisiMin: son.yazarSayisiMin + 1, yazarSayisiMax: null, ilkIsim: 0.1 });
  });

  it('sunucunun 400 gerekçesini tablonun üstünde gösterir ve girilenleri korur', async () => {
    sahteSunucu({ hata: { govde: { hata: 'Yazar çarpanı aralıkları geçersiz: 3 yazar için satır yok' } } });
    ciz('/admin/ek1');
    const alan = await screen.findByRole('textbox', { name: 'Satır 2 ilk isim' });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,9');
    await kullanici.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByText(/3 yazar için satır yok/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Satır 2 ilk isim' })).toHaveValue('0,9');
  });
});

describe('Tavanlar sayfası', () => {
  it('sayısal parametreyi PATCH eder', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/tavanlar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Tavan 9 oran' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,25');
    await kullanici.click(within(alan.closest('form')).getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0]).toMatchObject({ yol: '/api/admin/tavanlar/9', method: 'PATCH', govde: { parametreler: { oran: 0.25 } } });
    expect(screen.getByRole('textbox', { name: 'Tavan 9 oran' })).toHaveValue('0,25');
  });

  it('400 gerekçesini alan yollarıyla gösterir ve alanı eski değere döndürür', async () => {
    sahteSunucu({ hata: { govde: { hata: 'Bu alan panelden değiştirilemez', ayrinti: ['oran'] } } });
    ciz('/admin/tavanlar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Tavan 9 oran' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,3');
    await kullanici.click(within(alan.closest('form')).getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByText('Bu alan panelden değiştirilemez: oran')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tavan 9 oran' })).toHaveValue('0,2');
  });

  it('tam sayı olması gereken alana ondalık girilirse istek atmaz', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/tavanlar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Tavan 1 maxAdet' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '1,5');
    await kullanici.click(within(alan.closest('form')).getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByText('Bu alan tam sayı olmalıdır: maxAdet')).toBeInTheDocument();
    expect(yazmalar).toHaveLength(0);
  });
});

describe('Arka plan yenilemesi', () => {
  it('yenileme başarısız olursa düzenleyiciler ve girilen değer korunur, hata kapatılabilir bir uyarıdır', async () => {
    let get = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => (++get === 1 ? yanit(seed) : yanit({ hata: 'Sunucu hatası' }, 500))),
    );
    ciz('/admin/tavanlar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Tavan 9 oran' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '0,4');
    window.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText('Sunucu hatası')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tavan 9 oran' })).toHaveValue('0,4');
    await kullanici.click(screen.getByRole('button', { name: 'Kapat' }));
    await waitFor(() => expect(screen.queryByText('Sunucu hatası')).not.toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: 'Tavan 9 oran' })).toHaveValue('0,4');
  });
});

describe('Koşullar sayfası', () => {
  it('seçilen kadro ve alanın koşullarını sıra numarasına göre, alt koşullar üstün altında listeler', async () => {
    sahteSunucu();
    ciz('/admin/kosullar');
    await screen.findByRole('textbox', { name: 'Koşul 15 esik' });
    const sira = [...document.querySelectorAll('[aria-label^="Koşul "][class*="MuiPaper"]')].map((e) => e.getAttribute('aria-label'));
    // Üst koşul (BIRINDEN_BIRI, sira 0) ve çocukları (2, 3, 4) önce gelir; ardından sira 1, 2, 3 ...
    expect(sira.slice(0, 8)).toEqual(['Koşul 1', 'Koşul 2', 'Koşul 3', 'Koşul 4', 'Koşul 14', 'Koşul 15', 'Koşul 16', 'Koşul 17']);
    expect(screen.queryByRole('textbox', { name: 'Koşul 33 adet' })).not.toBeInTheDocument();

    const kullanici = userEvent.setup();
    await kullanici.selectOptions(screen.getByLabelText('Kadro'), 'DOCENT');
    expect(await screen.findByRole('textbox', { name: 'Koşul 33 adet' })).toBeInTheDocument();
  });

  it('koşul eşiğini düzenler: yalnızca değişen yaprak PATCH edilir', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/kosullar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Koşul 15 esik' });
    expect(alan).toHaveValue('60');
    await kullanici.clear(alan);
    await kullanici.type(alan, '70');
    await kullanici.click(within(alan.closest('form')).getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0]).toMatchObject({ yol: '/api/admin/kosullar/15', method: 'PATCH', govde: { parametreler: { esik: 70 } } });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Koşul 15 esik' })).toHaveValue('70'));
  });

  it('iç içe sayısal yapraklar nokta yoluyla düzenlenir', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/kosullar');
    const kullanici = userEvent.setup();
    await kullanici.selectOptions(await screen.findByLabelText('Kadro'), 'DOCENT');
    const alan = await screen.findByRole('textbox', { name: 'Koşul 36 altEsik.esik' });
    await kullanici.clear(alan);
    await kullanici.type(alan, '40');
    await kullanici.click(within(alan.closest('form')).getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0].govde).toEqual({ parametreler: { altEsik: { esik: 40 } } });
  });

  it('kodlar, kod listeleri ve metin alanları düzenlenemez, salt okunur görünür', async () => {
    sahteSunucu();
    ciz('/admin/kosullar');
    await screen.findByRole('textbox', { name: 'Koşul 15 esik' });
    expect(screen.queryByRole('textbox', { name: /kodlar/ })).not.toBeInTheDocument();
    expect(screen.getByText('kodlar: A-1a, A-1b, A-2a, A-2b, A-3a')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /beyanKodu|tip/ })).not.toBeInTheDocument();
    expect(screen.getByText('beyanKodu: SANAYI_ISBIRLIGI')).toBeInTheDocument();
    expect(screen.getAllByText('beklenen.esit: evet').length).toBeGreaterThan(0);
  });

  it('mesaj şablonunu kaydeder', async () => {
    const { yazmalar } = sahteSunucu();
    ciz('/admin/kosullar');
    const kullanici = userEvent.setup();
    const alan = await screen.findByRole('textbox', { name: 'Koşul 15 mesaj şablonu' });
    await kullanici.clear(alan);
    await kullanici.type(alan, 'Yeni mesaj');
    await kullanici.click(screen.getByRole('button', { name: 'Koşul 15 şablonu kaydet' }));
    await waitFor(() => expect(yazmalar).toHaveLength(1));
    expect(yazmalar[0].govde).toEqual({ mesajSablonu: 'Yeni mesaj' });
  });
});

describe('Admin oturumu', () => {
  it('yazma isteğinde 401 gelirse oturum kapanır ve girişe yönlenir', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((yol, secenek = {}) =>
        (secenek.method ?? 'GET') === 'GET' ? yanit(seed) : yanit({ hata: 'Oturum geçersiz, yeniden giriş yapın' }, 401),
      ),
    );
    ciz('/admin/puanlar');
    const alan = await screen.findByRole('textbox', { name: puanAdi });
    const kullanici = userEvent.setup();
    await kullanici.clear(alan);
    await kullanici.type(alan, '80{Enter}');
    await kullanici.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Girişe git' }));
    expect(await screen.findByRole('heading', { name: 'Yönetim girişi' })).toBeInTheDocument();
    expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  });
});
