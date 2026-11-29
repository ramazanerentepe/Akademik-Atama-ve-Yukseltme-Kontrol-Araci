// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { jsonIndir, jsonOku, jsonYukle } from '../../frontend/js/jsonDosya.js';
import { baslangicDurumu, kayitDeposuOlustur, kayitReducer, kayitVarMi } from '../../frontend/js/kayit.js';
import { KAYIT_ANAHTARI as ANAHTAR } from './yardimcilar/ortam.js';

const dosya = (icerik) => new File([icerik], 'kayit.json', { type: 'application/json' });
const metinOku = (blob) =>
  new Promise((coz) => {
    const o = new FileReader();
    o.onload = () => coz(o.result);
    o.readAsText(blob);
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

  it('GERI_YUKLE silinen kaydı özgün kimlik ve sırayla geri koyar, var olan kimliğe dokunmaz', () => {
    const f = (id) => ({ id, kod: 'G-1' });
    const d = { ...baslangicDurumu(), faaliyetler: [f('1'), f('3')] };
    const geri = kayitReducer(d, { tur: 'GERI_YUKLE', faaliyet: f('2'), sira: 1 });
    expect(geri.faaliyetler.map((x) => x.id)).toEqual(['1', '2', '3']);
    expect(kayitReducer(geri, { tur: 'GERI_YUKLE', faaliyet: f('2'), sira: 0 })).toBe(geri);
    expect(kayitReducer(d, { tur: 'GERI_YUKLE', faaliyet: f('9'), sira: 99 }).faaliyetler.map((x) => x.id)).toEqual(['1', '3', '9']);
  });

  it('YUKLE durumu değiştirir, SIFIRLA başlangıca döner', () => {
    const yeni = { ...baslangicDurumu(), kuralSetiGuncellenme: 'v2' };
    let d = kayitReducer(baslangicDurumu(), { tur: 'YUKLE', durum: yeni });
    expect(d.kuralSetiGuncellenme).toBe('v2');
    d = kayitReducer(d, { tur: 'SIFIRLA' });
    expect(d).toEqual(baslangicDurumu());
  });

  it('YENI_HESAP boş durumla başlar ve verilen damgayı alır; damgasız eylemde damga null kalır', () => {
    const dolu = { ...baslangicDurumu(), kuralSetiGuncellenme: 'eski', aday: { ...baslangicDurumu().aday, kadro: 'DOCENT' } };
    expect(kayitReducer(dolu, { tur: 'YENI_HESAP', damga: 'yeni' })).toEqual({ ...baslangicDurumu(), kuralSetiGuncellenme: 'yeni' });
    expect(kayitReducer(dolu, { tur: 'YENI_HESAP' })).toEqual(baslangicDurumu());
  });

  it('GECERSIZLERI_KALDIR kodu geçerli listede olmayanları siler, boş kodlu kayda dokunmaz', () => {
    const f = (id, kod) => ({ id, kod });
    const d = { ...baslangicDurumu(), faaliyetler: [f('1', 'A-1a'), f('2', 'ESKI'), f('3', ''), f('4', 'ESKI2')] };
    const yeni = kayitReducer(d, { tur: 'GECERSIZLERI_KALDIR', gecerliKodlar: ['A-1a'], damga: 'g' });
    expect(yeni.faaliyetler.map((x) => x.id)).toEqual(['1', '3']);
    expect(yeni.kuralSetiGuncellenme).toBe('g');
  });

  it('SURUM_DAMGALA yalnızca damgayı yeniler; YUKLE ve SIFIRLA damgayı kendisi belirler', () => {
    const d = { ...baslangicDurumu(), kuralSetiGuncellenme: 'eski' };
    expect(kayitReducer(d, { tur: 'SURUM_DAMGALA', damga: 'yeni' })).toEqual({ ...d, kuralSetiGuncellenme: 'yeni' });
    expect(kayitReducer(d, { tur: 'SURUM_DAMGALA' })).toBe(d);
    expect(kayitReducer(d, { tur: 'SIFIRLA', damga: 'yeni' }).kuralSetiGuncellenme).toBeNull();
    expect(kayitReducer(d, { tur: 'YUKLE', durum: { ...d, kuralSetiGuncellenme: 'dosya' }, damga: 'yeni' }).kuralSetiGuncellenme).toBe('dosya');
  });

  it('kayitVarMi kadro ya da faaliyet varsa doğrudur', () => {
    expect(kayitVarMi(baslangicDurumu())).toBe(false);
    expect(kayitVarMi({ ...baslangicDurumu(), aday: { ...baslangicDurumu().aday, kadro: 'DOCENT' } })).toBe(true);
    expect(kayitVarMi({ ...baslangicDurumu(), faaliyetler: [{ id: 'a', kod: 'A-1a' }] })).toBe(true);
  });
});

describe('kayıt deposu', () => {
  it('durumu localStorage içine yazar ve yeniden açılışta geri okur', () => {
    const ilk = kayitDeposuOlustur();
    ilk.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } });
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).aday.kadro).toBe('PROF');
    expect(kayitDeposuOlustur().durum.aday.kadro).toBe('PROF');
  });

  it('açılışta kayda yazmaz (mevcut kayıt olduğu gibi kalır)', () => {
    const ham = '{"surum":1,"aday":{"kadro":"DOCENT"},"faaliyetler":[]}';
    localStorage.setItem(ANAHTAR, ham);
    kayitDeposuOlustur();
    expect(localStorage.getItem(ANAHTAR)).toBe(ham);
  });

  it('localStorage okuması hata verirse boş durumla açılır', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim yok');
    });
    expect(kayitDeposuOlustur().durum).toEqual(baslangicDurumu());
  });

  it('bozuk JSON içeren kayıtla boş durumla açılır', () => {
    localStorage.setItem(ANAHTAR, '{bozuk');
    expect(kayitDeposuOlustur().durum).toEqual(baslangicDurumu());
  });

  it('localStorage yazması hata verirse fırlatmaz, durum bellekte güncellenir', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota');
    });
    const depo = kayitDeposuOlustur();
    expect(() => depo.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } })).not.toThrow();
    expect(depo.durum.aday.kadro).toBe('PROF');
  });

  it('aboneler değişiklikte durum ve eylemle çağrılır; değişmeyen eylem bildirmez', () => {
    const depo = kayitDeposuOlustur();
    const dinleyici = vi.fn();
    const birak = depo.abone(dinleyici);
    depo.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } });
    expect(dinleyici).toHaveBeenCalledWith(depo.durum, { tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } });
    depo.gonder({ tur: 'SURUM_DAMGALA' });
    expect(dinleyici).toHaveBeenCalledTimes(1);
    birak();
    depo.gonder({ tur: 'SIFIRLA' });
    expect(dinleyici).toHaveBeenCalledTimes(1);
  });

  it('kural seti yüklüyken yapılan her değişiklik güncel sürümü damgalar; sürüm yoksa damga değişmez', () => {
    const depo = kayitDeposuOlustur(() => '2026-11-25T14:32:00.000Z');
    depo.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } });
    depo.gonder({ tur: 'FAALIYET_EKLE', faaliyet: { kod: 'A-1a' } });
    expect(JSON.parse(localStorage.getItem(ANAHTAR)).kuralSetiGuncellenme).toBe('2026-11-25T14:32:00.000Z');
    localStorage.clear();
    const damgasiz = kayitDeposuOlustur();
    damgasiz.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'DOCENT' } });
    expect(damgasiz.durum.kuralSetiGuncellenme).toBeNull();
  });

  it('SURUM_DAMGALA kayıtlı eski damgayı güncel sürümle yeniler', () => {
    localStorage.setItem(ANAHTAR, JSON.stringify({ surum: 1, kuralSetiGuncellenme: 'eski', aday: { kadro: 'DOCENT' }, faaliyetler: [] }));
    const depo = kayitDeposuOlustur(() => 'yeni');
    expect(depo.durum.kuralSetiGuncellenme).toBe('eski');
    depo.gonder({ tur: 'SURUM_DAMGALA' });
    expect(depo.durum.kuralSetiGuncellenme).toBe('yeni');
    expect(depo.durum.aday.kadro).toBe('DOCENT');
  });
});

describe('JSON indir / yükle', () => {
  it('jsonIndir doğru adla dosya indirir ve URL bir sonraki turda serbest bırakılır', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
    vi.setSystemTime(new Date('2026-03-04T12:00:00'));
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    let indirilen;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function tikla() {
      indirilen = this.download;
    });
    jsonIndir(baslangicDurumu(), '2026-01-01');
    expect(indirilen).toBe('akademik-puan-2026-03-04.json');
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(URL.createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('indirilen dosya geri yüklenince aynı durum elde edilir (biçim eskiyle aynı)', async () => {
    const a = kayitDeposuOlustur();
    a.gonder({ tur: 'FAALIYET_EKLE', faaliyet: { kod: 'K1', tarih: '2020-01-01' } });
    let blob;
    URL.createObjectURL = vi.fn((b) => {
      blob = b;
      return 'blob:y';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    jsonIndir(a.durum, 'v1');
    const icerik = await metinOku(blob);
    expect(Object.keys(JSON.parse(icerik))).toEqual(['surum', 'kuralSetiGuncellenme', 'aday', 'faaliyetler']);
    localStorage.clear();
    const b = kayitDeposuOlustur();
    await jsonYukle(b, dosya(icerik));
    expect(b.durum.faaliyetler).toHaveLength(1);
    expect(b.durum.faaliyetler[0]).toMatchObject({ kod: 'K1', tarih: '2020-01-01' });
    expect(b.durum.kuralSetiGuncellenme).toBe('v1');
  });

  it('bozuk dosyada "Dosya okunamadı" fırlatır ve durumu korur', async () => {
    const depo = kayitDeposuOlustur();
    depo.gonder({ tur: 'ADAY_GUNCELLE', alanlar: { kadro: 'PROF' } });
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
      await expect(jsonYukle(depo, dosya(b))).rejects.toThrow('Dosya okunamadı');
    }
    expect(depo.durum.aday.kadro).toBe('PROF');
  });

  it('eksik aday alanları varsayılanla doldurulur', async () => {
    const d = await jsonOku(dosya('{"surum":1,"aday":{"kadro":"DOC"},"faaliyetler":[]}'));
    expect(d.aday).toEqual({ ...baslangicDurumu().aday, kadro: 'DOC' });
  });

  it('farklı kural seti sürümünde uyarı döner, aynıysa ya da sürüm verilmezse null', async () => {
    const depo = kayitDeposuOlustur();
    const icerik = '{"surum":1,"kuralSetiGuncellenme":"eski","aday":{},"faaliyetler":[]}';
    expect((await jsonYukle(depo, dosya(icerik), 'yeni')).uyari).toBe(
      'Bu kayıt farklı bir kural seti sürümüyle oluşturulmuş, sonuçlar değişebilir.',
    );
    expect((await jsonYukle(depo, dosya(icerik), 'eski')).uyari).toBeNull();
    expect((await jsonYukle(depo, dosya(icerik))).uyari).toBeNull();
  });

  it('JSON yükleme dosyadaki damgayı korur (güncel sürümle damgalamaz)', async () => {
    const depo = kayitDeposuOlustur(() => 'yeni');
    await jsonYukle(depo, dosya('{"surum":1,"kuralSetiGuncellenme":"dosya","aday":{},"faaliyetler":[]}'), 'yeni');
    expect(depo.durum.kuralSetiGuncellenme).toBe('dosya');
  });
});
