import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { baslangicDurumu, kayitReducer, useYerelKayit } from '../src/kayit/useYerelKayit.js';

const ANAHTAR = 'akademik-puan-kayit';

function dosya(icerik) {
  return new File([icerik], 'kayit.json', { type: 'application/json' });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('kayitReducer', () => {
  it('ADAY_GUNCELLE alanları birleştirir', () => {
    const d = kayitReducer(baslangicDurumu(), { tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT', doktoraTarihi: '2015-06-01' } });
    expect(d.aday.kadro).toBe('DOCENT');
    expect(d.aday.doktoraTarihi).toBe('2015-06-01');
    expect(d.aday.temelAlan).toBeNull();
  });

  it('BEYAN_GUNCELLE tek beyanı değiştirir', () => {
    let d = kayitReducer(baslangicDurumu(), { tur: 'BEYAN_GUNCELLE', anahtar: 'a', deger: true });
    d = kayitReducer(d, { tur: 'BEYAN_GUNCELLE', anahtar: 'b', deger: false });
    expect(d.aday.beyanlar).toEqual({ a: true, b: false });
  });

  it('FAALIYET_EKLE benzersiz dize id üretir, GUNCELLE ve SIL çalışır', () => {
    let d = kayitReducer(baslangicDurumu(), { tur: 'FAALIYET_EKLE', faaliyet: { kod: 'X1', baslik: 'a' } });
    d = kayitReducer(d, { tur: 'FAALIYET_EKLE', faaliyet: { kod: 'X2' } });
    const [a, b] = d.faaliyetler;
    expect(typeof a.id).toBe('string');
    expect(a.id).not.toBe(b.id);
    expect(a).toMatchObject({ kod: 'X1', baslik: 'a', yazarSayisi: 1, baslicaEser: false });
    d = kayitReducer(d, { tur: 'FAALIYET_GUNCELLE', id: a.id, alanlar: { baslik: 'yeni' } });
    expect(d.faaliyetler[0].baslik).toBe('yeni');
    d = kayitReducer(d, { tur: 'FAALIYET_SIL', id: a.id });
    expect(d.faaliyetler.map((f) => f.id)).toEqual([b.id]);
  });

  it('YUKLE durumu değiştirir, SIFIRLA başlangıca döner', () => {
    const yeni = { ...baslangicDurumu(), kuralSetiGuncellenme: 'v2' };
    let d = kayitReducer(baslangicDurumu(), { tur: 'YUKLE', durum: yeni });
    expect(d.kuralSetiGuncellenme).toBe('v2');
    d = kayitReducer(d, { tur: 'SIFIRLA' });
    expect(d).toEqual(baslangicDurumu());
  });
});

describe('useYerelKayit', () => {
  it('durumu localStorage içine yazar ve yeniden açılışta geri okur', () => {
    const ilk = renderHook(() => useYerelKayit());
    act(() => ilk.result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } }));
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).aday.kadro).toBe('PROF');
    ilk.unmount();
    const ikinci = renderHook(() => useYerelKayit());
    expect(ikinci.result.current.durum.aday.kadro).toBe('PROF');
  });

  it('localStorage okuması hata verirse boş durumla açılır', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim yok');
    });
    const { result } = renderHook(() => useYerelKayit());
    expect(result.current.durum).toEqual(baslangicDurumu());
  });

  it('bozuk JSON içeren kayıtla boş durumla açılır', () => {
    localStorage.setItem(ANAHTAR, '{bozuk');
    const { result } = renderHook(() => useYerelKayit());
    expect(result.current.durum).toEqual(baslangicDurumu());
  });

  it('localStorage yazması hata verirse fırlatmaz', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    const { result } = renderHook(() => useYerelKayit());
    expect(() => act(() => result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } }))).not.toThrow();
    expect(result.current.durum.aday.kadro).toBe('PROF');
  });

  it('jsonIndir doğru adla dosya indirir ve URL serbest bırakılır', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
    vi.setSystemTime(new Date('2026-03-04T12:00:00'));
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    let indirilen;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function tikla() {
      indirilen = this.download;
    });
    const { result } = renderHook(() => useYerelKayit());
    result.current.jsonIndir('2026-01-01');
    expect(indirilen).toBe('akademik-puan-2026-03-04.json');
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(URL.createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(document.querySelector('a[download]')).toBeNull();
    // İndirmenin başlaması için URL bir sonraki turda serbest bırakılır.
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('indirilen dosya geri yüklenince aynı durum elde edilir', async () => {
    const a = renderHook(() => useYerelKayit());
    act(() => a.result.current.gonder({ tur: 'FAALIYET_EKLE', faaliyet: { kod: 'K1', tarih: '2020-01-01' } }));
    let blob;
    URL.createObjectURL = vi.fn((b) => {
      blob = b;
      return 'blob:y';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    a.result.current.jsonIndir('v1');
    const icerik = await new Promise((coz) => {
      const o = new FileReader();
      o.onload = () => coz(o.result);
      o.readAsText(blob);
    });
    a.unmount();
    localStorage.clear();
    const b = renderHook(() => useYerelKayit());
    await act(() => b.result.current.jsonYukle(dosya(icerik)));
    expect(b.result.current.durum.faaliyetler).toHaveLength(1);
    expect(b.result.current.durum.faaliyetler[0]).toMatchObject({ kod: 'K1', tarih: '2020-01-01' });
    expect(b.result.current.durum.kuralSetiGuncellenme).toBe('v1');
  });

  it('bozuk dosyada hata fırlatır ve durumu korur', async () => {
    const { result } = renderHook(() => useYerelKayit());
    act(() => result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } }));
    const bozuklar = [
      '{bozuk',
      '[]',
      '{"surum":2,"aday":{},"faaliyetler":[]}',
      '{"surum":1,"aday":null,"faaliyetler":[]}',
      '{"surum":1,"aday":{},"faaliyetler":{}}',
      '{"surum":1,"aday":{},"faaliyetler":[{"id":5,"kod":"A"}]}',
      '{"surum":1,"aday":{},"faaliyetler":[{"id":"a"}]}',
    ];
    for (const b of bozuklar) {
      await expect(result.current.jsonYukle(dosya(b))).rejects.toThrow('Dosya okunamadı');
    }
    expect(result.current.durum.aday.kadro).toBe('PROF');
  });

  it('eksik aday alanları varsayılanla doldurulur', async () => {
    const { result } = renderHook(() => useYerelKayit());
    await act(() => result.current.jsonYukle(dosya('{"surum":1,"aday":{"kadro":"DOC"},"faaliyetler":[]}')));
    expect(result.current.durum.aday).toEqual({ ...baslangicDurumu().aday, kadro: 'DOC' });
  });

  it('farklı kural seti sürümünde uyarı döner, aynıysa null', async () => {
    const { result } = renderHook(() => useYerelKayit());
    const icerik = '{"surum":1,"kuralSetiGuncellenme":"eski","aday":{},"faaliyetler":[]}';
    let sonuc;
    await act(async () => {
      sonuc = await result.current.jsonYukle(dosya(icerik), 'yeni');
    });
    expect(sonuc.uyari).toBe('Bu kayıt farklı bir kural seti sürümüyle oluşturulmuş, sonuçlar değişebilir.');
    await act(async () => {
      sonuc = await result.current.jsonYukle(dosya(icerik), 'eski');
    });
    expect(sonuc.uyari).toBeNull();
  });
});

describe('kural seti sürüm damgası', () => {
  const kayitliDamga = () => JSON.parse(localStorage.getItem(ANAHTAR)).kuralSetiGuncellenme;

  it('kural seti yüklüyken yapılan her değişiklik güncel sürümü damgalar', () => {
    const { result } = renderHook(() => useYerelKayit('2026-11-25T14:32:00.000Z'));
    act(() => result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } }));
    expect(result.current.durum.kuralSetiGuncellenme).toBe('2026-11-25T14:32:00.000Z');
    expect(kayitliDamga()).toBe('2026-11-25T14:32:00.000Z');

    act(() => result.current.gonder({ tur: 'BEYAN_GUNCELLE', anahtar: 'X', deger: 1 }));
    act(() => result.current.gonder({ tur: 'FAALIYET_EKLE', faaliyet: { kod: 'A-1a' } }));
    expect(result.current.durum.kuralSetiGuncellenme).toBe('2026-11-25T14:32:00.000Z');
  });

  it('sürüm verilmezse damga değişmez', () => {
    const { result } = renderHook(() => useYerelKayit());
    act(() => result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } }));
    expect(result.current.durum.kuralSetiGuncellenme).toBeNull();
  });

  it('SURUM_DAMGALA yalnızca damgayı yeniler', () => {
    localStorage.setItem(
      ANAHTAR,
      JSON.stringify({ surum: 1, kuralSetiGuncellenme: 'eski', aday: { kadro: 'DOCENT' }, faaliyetler: [] }),
    );
    const { result } = renderHook(() => useYerelKayit('yeni'));
    expect(result.current.durum.kuralSetiGuncellenme).toBe('eski');
    act(() => result.current.gonder({ tur: 'SURUM_DAMGALA' }));
    expect(result.current.durum.kuralSetiGuncellenme).toBe('yeni');
    expect(result.current.durum.aday.kadro).toBe('DOCENT');
  });

  it('YENI_HESAP boş durumla başlar ve verilen damgayı alır; damgasız eylemde damga null kalır', () => {
    const dolu = { ...baslangicDurumu(), kuralSetiGuncellenme: 'eski', aday: { ...baslangicDurumu().aday, kadro: 'DOCENT' } };
    const yeni = kayitReducer(dolu, { tur: 'YENI_HESAP', damga: 'yeni' });
    expect(yeni).toEqual({ ...baslangicDurumu(), kuralSetiGuncellenme: 'yeni' });
    expect(kayitReducer(dolu, { tur: 'YENI_HESAP' })).toEqual(baslangicDurumu());
  });

  it('GECERSIZLERI_KALDIR kodu geçerli listede olmayanları siler, boş kodlu kayda dokunmaz', () => {
    const f = (id, kod) => ({ id, kod });
    const d = { ...baslangicDurumu(), faaliyetler: [f('1', 'A-1a'), f('2', 'ESKI'), f('3', ''), f('4', 'ESKI2')] };
    const yeni = kayitReducer(d, { tur: 'GECERSIZLERI_KALDIR', gecerliKodlar: ['A-1a'], damga: 'g' });
    expect(yeni.faaliyetler.map((x) => x.id)).toEqual(['1', '3']);
    expect(yeni.kuralSetiGuncellenme).toBe('g');
  });

  it('SIFIRLA damgayı da temizler, JSON yükleme dosyadaki damgayı korur', async () => {
    const { result } = renderHook(() => useYerelKayit('yeni'));
    act(() => result.current.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } }));
    act(() => result.current.gonder({ tur: 'SIFIRLA' }));
    expect(result.current.durum.kuralSetiGuncellenme).toBeNull();
    await act(() =>
      result.current.jsonYukle(dosya('{"surum":1,"kuralSetiGuncellenme":"dosya","aday":{},"faaliyetler":[]}'), 'yeni'),
    );
    expect(result.current.durum.kuralSetiGuncellenme).toBe('dosya');
  });
});
