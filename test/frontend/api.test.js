// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { apiIstek, BES_DAKIKA, kuralSetiDeposuOlustur } from '../../frontend/js/api.js';
import { kuralSeti, yanit } from './yardimcilar/ortam.js';

const metinYanit = (metin, durum = 200) => Promise.resolve(new Response(metin, { status: durum }));

describe('apiIstek', () => {
  it('2xx yanıtta JSON gövdeyi döndürür', async () => {
    vi.stubGlobal('fetch', vi.fn(() => metinYanit('{"a":1}')));
    await expect(apiIstek('/api/x')).resolves.toEqual({ a: 1 });
  });

  it('2xx olmayan yanıtta durum, hata mesajı ve ayrıntıyı taşır', async () => {
    vi.stubGlobal('fetch', vi.fn(() => metinYanit('{"hata":"Yetkisiz","ayrinti":{"x":1}}', 401)));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 401, mesaj: 'Yetkisiz', ayrinti: { x: 1 } });
  });

  it('ağ hatasında durum 0 olur', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 0, mesaj: 'Sunucuya ulaşılamadı.' });
  });

  it('2xx yanıtta boş ya da bozuk gövde GET için hatadır', async () => {
    vi.stubGlobal('fetch', vi.fn(() => metinYanit('<html>')));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 200, mesaj: 'Geçersiz yanıt' });
    vi.stubGlobal('fetch', vi.fn(() => metinYanit('')));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 200, mesaj: 'Geçersiz yanıt' });
  });

  it('gövde ve token başlıklarını ekler', async () => {
    const sahte = vi.fn(() => metinYanit('{}'));
    vi.stubGlobal('fetch', sahte);
    await apiIstek('/api/x', { method: 'POST', govde: { a: 1 }, token: 't' });
    expect(sahte).toHaveBeenCalledWith('/api/x', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
      body: '{"a":1}',
    });
  });
});

describe('kural seti deposu', () => {
  it('yükler ve KuralSeti nesnesine çevirir', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit(kuralSeti)));
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    expect(depo.durum.yukleniyor).toBe(true);
    await depo.yukle();
    expect(depo.durum.yukleniyor).toBe(false);
    expect(depo.durum.veri.ad).toBe(kuralSeti.ad);
    expect(typeof depo.durum.kuralSeti.faaliyetTuru).toBe('function');
  });

  it('başarısız ilk istek bir kez yeniden denenir', async () => {
    const sahte = vi.fn().mockRejectedValueOnce(new TypeError('x')).mockImplementation(() => yanit(kuralSeti));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrarBekleme: 1 });
    await depo.yukle();
    expect(sahte).toHaveBeenCalledTimes(2);
    expect(depo.durum.hata).toBeNull();
    expect(depo.durum.veri).not.toBeNull();
  });

  it('bozuk kural seti hata olur', async () => {
    const bozuk = { ...kuralSeti, faaliyetTurleri: [{ kod: 'X', ad: 'x', kategori: 'A', puanlamaYontemi: 'YOK_BOYLE' }] };
    vi.stubGlobal('fetch', vi.fn(() => yanit(bozuk)));
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    await depo.yukle();
    expect(depo.durum.veri).toBeNull();
    expect(depo.durum.hata).toMatchObject({ durum: 0 });
  });

  it('5 dakikadan eskiyse sekmeye dönüşte yenilenir; daha tazeyse istek atılmaz', async () => {
    let simdi = 1_000_000;
    const sahte = vi.fn(() => yanit(kuralSeti));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrar: 0, simdi: () => simdi });
    depo.dinle();
    await depo.yukle();
    simdi += BES_DAKIKA - 1;
    window.dispatchEvent(new Event('focus'));
    await depo.tazeleGerekirse();
    expect(sahte).toHaveBeenCalledTimes(1);
    simdi += 2;
    document.dispatchEvent(new Event('visibilitychange'));
    await depo.tazeleGerekirse();
    expect(sahte).toHaveBeenCalledTimes(2);
  });

  it('arka plan yenilemesi başarısız olsa da veri korunur; aynı yanıt aboneleri uyarmaz', async () => {
    const sahte = vi.fn().mockImplementationOnce(() => yanit(kuralSeti)).mockImplementationOnce(() => yanit(kuralSeti)).mockRejectedValue(new TypeError('x'));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    await depo.yukle();
    const ilk = depo.durum.kuralSeti;
    const dinleyici = vi.fn();
    depo.abone(dinleyici);
    await depo.yukle();
    expect(dinleyici).not.toHaveBeenCalled();
    expect(depo.durum.kuralSeti).toBe(ilk);
    await depo.yukle();
    expect(depo.durum.veri).not.toBeNull();
    expect(depo.durum.hata).not.toBeNull();
  });

  it('değişen kural seti aboneleri yeni veriyle uyarır', async () => {
    const sahte = vi.fn().mockImplementationOnce(() => yanit(kuralSeti)).mockImplementation(() => yanit({ ...kuralSeti, ad: 'Yeni ad' }));
    vi.stubGlobal('fetch', sahte);
    const depo = kuralSetiDeposuOlustur({ tekrar: 0 });
    await depo.yukle();
    const dinleyici = vi.fn();
    depo.abone(dinleyici);
    await depo.yukle();
    expect(dinleyici).toHaveBeenCalledWith(expect.objectContaining({ veri: expect.objectContaining({ ad: 'Yeni ad' }) }));
  });
});
