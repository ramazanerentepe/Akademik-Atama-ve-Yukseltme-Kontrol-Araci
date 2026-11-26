import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiIstek } from '../src/api/istemci.js';

function yanit(metin, durum = 200) {
  return Promise.resolve(new Response(metin, { status: durum }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiIstek', () => {
  it('2xx yanıtta JSON gövdeyi döndürür', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit('{"a":1}')));
    await expect(apiIstek('/api/x')).resolves.toEqual({ a: 1 });
  });

  it('2xx olmayan yanıtta durum ve hata mesajını taşır', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit('{"hata":"Yetkisiz"}', 401)));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 401, mesaj: 'Yetkisiz' });
  });

  it('ağ hatasında durum 0 olur', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 0 });
  });

  it('2xx yanıtta boş ya da bozuk gövde GET için hatadır', async () => {
    vi.stubGlobal('fetch', vi.fn(() => yanit('<html>')));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 200, mesaj: 'Geçersiz yanıt' });
    vi.stubGlobal('fetch', vi.fn(() => yanit('')));
    await expect(apiIstek('/api/x')).rejects.toMatchObject({ durum: 200, mesaj: 'Geçersiz yanıt' });
  });
});
