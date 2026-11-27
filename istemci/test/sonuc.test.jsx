import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HesaplamaMotoru, KuralSeti } from '@akademik-puan/hesaplama';
import KosulKarti from '../src/bilesenler/KosulKarti.jsx';
import SonucAdimi, { DEGERLENDIRME_NOTU } from '../src/sayfalar/hesap/SonucAdimi.jsx';
import { kuralSeti as kuralSetiJson } from './yardimcilar/kuralSeti.js';

const kuralSeti = KuralSeti.jsondanOlustur(kuralSetiJson);
const veri = { ...kuralSetiJson, guncellenmeTarihi: '2026-11-25T14:32:00.000Z' };

function hesapla(aday, faaliyetler) {
  return new HesaplamaMotoru(kuralSeti).calistir(faaliyetler, aday).toJSON();
}

const docent = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' };
const makale = {
  id: 'a', kod: 'A-1a', baslik: 'Üç yazarlı makale', secenek: 'Q1', yazarSayisi: 3, yazarSirasi: 2,
  baslicaEser: true, tarih: '2022-01-01',
};
const bilinmeyen = { id: 'z', kod: 'Z-9', baslik: 'Eski kayıt' };

function ciz(aday, faaliyetler, jsonIndir = vi.fn()) {
  const rapor = hesapla(aday, faaliyetler);
  render(
    <SonucAdimi
      kuralSetiVeri={veri}
      aday={aday}
      rapor={rapor}
      hata={null}
      faaliyetler={faaliyetler}
      jsonIndir={jsonIndir}
    />,
  );
  return { rapor, jsonIndir };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Sonuç adımı', () => {
  it('sağlanmayan koşulda mesaj ve eksik görünür, özet bandı eksik koşulu söyler', () => {
    const { rapor } = ciz(docent, [makale]);
    const kosul = rapor.kosulSonuclari.find((k) => k.maddeNo === '11g');
    const kart = screen.getByText(/Madde 11g/).closest('.kosul-karti');
    expect(within(kart).getByText(kosul.mesaj)).toBeInTheDocument();
    expect(within(kart).getByText(/^Eksik: /)).toBeInTheDocument();
    const bant = screen.getByTestId('ozet-bandi');
    expect(bant).toHaveTextContent('Eksik koşul var');
    expect(bant).toHaveTextContent(/\d+ \/ \d+ koşul sağlandı/);
    expect(bant).toHaveTextContent('KTÜN');
    expect(bant).toHaveTextContent('Kural seti güncellenme: 25.11.2026');
    expect(bant).toHaveTextContent(/Rapor tarihi: \d{2}\.\d{2}\.\d{4}/);
  });

  it('başlıca eser koşulunda uymayan eserin nedeni görünür', () => {
    ciz(docent, [makale]);
    expect(screen.getAllByText(/Üç yazarlı makale \(A-1a\): tek yazarlı değil/).length).toBeGreaterThan(0);
  });

  it('Madde 7 alt sonuçları iç içe kartlar olarak listelenir', () => {
    const { rapor } = ciz(docent, [makale]);
    const madde7 = rapor.kosulSonuclari.find((k) => k.maddeNo === '7');
    expect(madde7.altSonuclar.length).toBeGreaterThan(0);
    const kart = screen.getAllByText(/Madde 7\b/)[0].closest('.kosul-karti');
    expect(kart.querySelectorAll('.kosul-karti').length).toBe(madde7.altSonuclar.length);
  });

  it('ikameli koşulda ana + ikame görünür', () => {
    ciz(docent, [makale]);
    expect(screen.getAllByText(/Ana \+ ikame: 0 \+ 0/).length).toBeGreaterThan(0);
  });

  it('Madde 8 için atama yılı beyanı yoksa bunu söyler', () => {
    ciz({ ...docent, kadro: 'DR_OGR_YENIDEN' }, []);
    expect(screen.getAllByText('Son atama yılı beyanı girilmemiş').length).toBeGreaterThan(0);
  });

  it('sayılan faaliyetler ayrıntılar bölümünde, varsayılan gizli', async () => {
    ciz(docent, [{ ...makale, id: 'b', baslik: 'Tek yazarlı', yazarSayisi: 1, yazarSirasi: 1 }]);
    const liste = [...document.querySelectorAll('.sayilan-liste')].find((l) =>
      l.textContent.includes('Tek yazarlı (A-1a)'),
    );
    expect(liste).not.toBeVisible();
    const kapsayici = liste.closest('.MuiCollapse-root');
    expect(kapsayici).toHaveClass('MuiCollapse-hidden');
    expect(getComputedStyle(kapsayici).visibility).toBe('hidden');
    const dugme = screen
      .getAllByRole('button', { name: 'Ayrıntıları göster' })
      .find((d) => d.parentElement.contains(liste));
    await userEvent.click(dugme);
    expect(kapsayici).not.toHaveClass('MuiCollapse-hidden');
    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(liste).toBeVisible();
  });

  it('tanımsız kodlu (eski kayıttan gelen) faaliyet uyarılar bölümünde listelenir', () => {
    ciz(docent, [makale, bilinmeyen]);
    const uyarilar = screen.getByRole('region', { name: 'Uyarılar' });
    expect(uyarilar).toHaveTextContent('Eski kayıt (Z-9): Bilinmeyen faaliyet kodu: Z-9');
  });

  it('faaliyet tablosu tarihi GG.AA.YYYY gösterir', () => {
    ciz(docent, [makale]);
    const tablo = screen.getByRole('table', { name: 'Rapordaki faaliyetler' });
    expect(within(tablo).getByText('01.01.2022')).toBeInTheDocument();
  });

  it('resmî değerlendirme notu gösterilir', () => {
    ciz(docent, []);
    expect(screen.getByTestId('degerlendirme-notu')).toHaveTextContent(DEGERLENDIRME_NOTU);
    expect(DEGERLENDIRME_NOTU).toBe(
      'Yalnızca girdiğiniz değerlere göre hesaplanır, belge kontrolü yapılmaz. Resmî değerlendirmenin yerini tutmaz.',
    );
  });

  it('yazdır düğmesi window.print çağırır', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    ciz(docent, []);
    await userEvent.click(screen.getByRole('button', { name: /^Yazdır/ }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('JSON indir kural seti güncellenme tarihini iletir', async () => {
    const { jsonIndir } = ciz(docent, []);
    await userEvent.click(screen.getByRole('button', { name: 'JSON indir' }));
    expect(jsonIndir).toHaveBeenCalledWith('2026-11-25T14:32:00.000Z');
  });
});

describe('Süzgeç ve durum', () => {
  const ustKartlar = () =>
    [...document.querySelectorAll('.kosul-karti')].filter(
      (k) => !k.parentElement.closest('.kosul-karti') && !k.closest('.suzgec-gizli'),
    );

  it('süzgeç doğru sayıda kart gösterir', async () => {
    const { rapor } = ciz(docent, [makale]);
    const toplam = rapor.kosulSonuclari.length;
    const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
    expect(saglanan).toBeGreaterThan(0);
    expect(saglanan).toBeLessThan(toplam);
    expect(ustKartlar()).toHaveLength(toplam);
    await userEvent.click(screen.getByRole('button', { name: 'Eksik olanlar' }));
    expect(ustKartlar()).toHaveLength(toplam - saglanan);
    // Süzgeçle gizlenenler DOM'da kalır (baskıda yazdir.css görünür kılar) ve ekranda display:none olur.
    const gizli = document.querySelectorAll('.suzgec-gizli');
    expect(gizli).toHaveLength(saglanan);
    expect(getComputedStyle(gizli[0]).display).toBe('none');
    expect(document.querySelectorAll('.kosul-karti').length).toBeGreaterThanOrEqual(toplam);
    await userEvent.click(screen.getByRole('button', { name: 'Sağlananlar' }));
    expect(ustKartlar()).toHaveLength(saglanan);
    await userEvent.click(screen.getByRole('button', { name: 'Tümü' }));
    expect(ustKartlar()).toHaveLength(toplam);
  });

  it('rozet ve dairesel ilerleme durumu yansıtır', () => {
    const { rapor } = ciz(docent, [makale]);
    const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
    expect(screen.getByText('Eksik koşul var')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', {
        name: `${rapor.kosulSonuclari.length} koşuldan ${saglanan} tanesi sağlandı`,
      }),
    ).toBeInTheDocument();
  });

  it('Faaliyetlere dön düğmesi geri çağrıyı tetikler', async () => {
    const don = vi.fn();
    render(
      <SonucAdimi
        kuralSetiVeri={veri}
        aday={docent}
        rapor={hesapla(docent, [])}
        hata={null}
        faaliyetler={[]}
        jsonIndir={vi.fn()}
        onFaaliyetlereDon={don}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Faaliyetlere dön' }));
    expect(don).toHaveBeenCalledTimes(1);
  });

  it('faaliyet dökümü kategori toplamlarını gösterir', () => {
    ciz(docent, [makale]);
    const tablo = screen.getByRole('table', { name: 'Kategori toplamları' });
    expect(within(tablo).getByRole('cell', { name: /^A( —|$)/ })).toBeInTheDocument();
  });

  it('kural setinde olmayan tür "?" kategorisinde toplanır (faaliyet tablosuyla aynı kural)', () => {
    ciz(docent, [makale, bilinmeyen]);
    const tablo = screen.getByRole('table', { name: 'Kategori toplamları' });
    expect(within(tablo).getByRole('cell', { name: /^\? — Kural setinde olmayan türler/ })).toBeInTheDocument();
    expect(within(tablo).queryByRole('cell', { name: /^Z( —|$)/ })).not.toBeInTheDocument();
  });
});

describe('Eksik tarih ipucu', () => {
  const profesor = { kadro: 'PROFESOR', temelAlan: 'MUH', doktoraTarihi: '2005-06-01', docentlikTarihi: '' };
  const IPUCU = 'Doçentlik tarihi girilmediği için bu koşulda faaliyet sayılmıyor';

  it('doçentlik tarihi boşken tarih sınırlı sağlanmayan koşulda ipucu gösterir', () => {
    const { rapor } = ciz(profesor, [makale]);
    const kosul = rapor.kosulSonuclari.find((k) => k.maddeNo === '13d');
    expect(kosul.saglandi).toBe(false);
    const kart = screen.getAllByText(/Madde 13d/)[0].closest('.kosul-karti');
    expect(within(kart).getByText(IPUCU)).toBeInTheDocument();
  });

  it('tarih girilmişse ipucu yoktur', () => {
    ciz({ ...profesor, docentlikTarihi: '2015-01-01' }, [makale]);
    expect(screen.queryByText(IPUCU)).not.toBeInTheDocument();
  });

  it('tarih sınırı olmayan koşulda ipucu yoktur', () => {
    ciz(profesor, [makale]);
    const kart = screen.getByText(/Madde 13a/).closest('.kosul-karti');
    expect(within(kart).queryByText(IPUCU)).not.toBeInTheDocument();
  });
});

describe('Özet bandı', () => {
  it('kadro ve temel alan etiketlerini gösterir', () => {
    ciz(docent, []);
    const bant = screen.getByTestId('ozet-bandi');
    expect(bant).toHaveTextContent('Doçent');
    expect(bant).toHaveTextContent('Mühendislik');
  });
});

describe('KosulKarti', () => {
  const kosul = (ek) => ({
    maddeNo: '7', aciklama: 'Birinden biri', gerekli: 1, mevcut: 1, saglandi: true, eksik: 0, mesaj: '',
    kullanilanlar: [], detay: {}, altSonuclar: [], ...ek,
  });

  it('sağlayan alt koşulu "Madde <no>" olarak yazar', () => {
    render(<KosulKarti sonuc={kosul({ detay: { saglayan: '7b' } })} faaliyetler={[]} />);
    expect(screen.getByText('Sağlayan: Madde 7b')).toBeInTheDocument();
  });

  it('aynı faaliyet kimliği yinelense de anahtar çakışması uyarısı vermez', () => {
    const hata = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <KosulKarti
        sonuc={kosul({ kullanilanlar: ['a', 'a'] })}
        faaliyetler={[{ id: 'a', kod: 'A-1a', baslik: 'Makale', puan: 10 }]}
      />,
    );
    expect(hata).not.toHaveBeenCalled();
  });
});
