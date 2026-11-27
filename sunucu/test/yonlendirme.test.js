// @ts-check
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { yonlendiriciOlustur } from '../src/yonlendirme.js';

const yonlendirici = (/** @type {any} */ secenek = {}) => yonlendiriciOlustur({ httpsPort: 8443, ...secenek });

describe('http yönlendiricisi', () => {
  test('sağlık denetimi yönlendirilmez, durum ok döner', async () => {
    const res = await request(yonlendirici()).get('/api/saglik');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ durum: 'ok' });
  });

  test('sorgu dizgesi olsa da sağlık yanıtlanır; başka yöntem yönlendirilir', async () => {
    expect((await request(yonlendirici()).get('/api/saglik?x=1')).status).toBe(200);
    expect((await request(yonlendirici()).post('/api/saglik').set('Host', 'ornek.com')).status).toBe(301);
  });

  test('geçerli host https adresine 301 ile yönlendirilir, yol ve sorgu korunur', async () => {
    const res = await request(yonlendirici()).get('/hesapla?a=1').set('Host', 'ornek.com:8080');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('https://ornek.com:8443/hesapla?a=1');
  });

  test('port eki: 443 ise eklenmez, dış port verilmişse o kullanılır', async () => {
    const r443 = await request(yonlendirici({ httpsPort: 443 })).get('/x').set('Host', 'ornek.com');
    expect(r443.headers.location).toBe('https://ornek.com/x');
    const dis = await request(yonlendirici({ disPort: 18443 })).get('/x').set('Host', 'localhost:18080');
    expect(dis.headers.location).toBe('https://localhost:18443/x');
    const disAyni = await request(yonlendirici({ disPort: 443 })).get('/x').set('Host', 'localhost:18080');
    expect(disAyni.headers.location).toBe('https://localhost/x');
  });

  test('IPv4 ve IPv6 host kabul edilir', async () => {
    const v4 = await request(yonlendirici()).get('/').set('Host', '10.0.0.5:8080');
    expect(v4.headers.location).toBe('https://10.0.0.5:8443/');
    const v6 = await request(yonlendirici()).get('/').set('Host', '[::1]:8080');
    expect(v6.headers.location).toBe('https://[::1]:8443/');
  });

  test.each([
    'evil.com/yol',
    'a b',
    'ornek.com@evil.com',
    'ornek.com:80:90',
    'ornek..com',
    '-x.com',
    'x.com:abc',
    '[::1',
    'a,b.com',
    'ornek.com:99999999',
  ])('kötü Host başlığı (%s) 400 döner', async (host) => {
    const res = await request(yonlendirici()).get('/').set('Host', host);
    expect(res.status).toBe(400);
    expect(res.headers.location).toBeUndefined();
  });

  test('mutlak biçimli ya da eksik istek hedefi 400 döner', () => {
    for (const [url, host] of [
      ['http://evil.com/', 'ornek.com'],
      ['//evil.com', undefined],
    ]) {
      /** @type {{ durum: number }} */
      const yanit = { durum: 0 };
      const res = {
        setHeader() {},
        writeHead(/** @type {number} */ k) { yanit.durum = k; },
        end() {},
      };
      yonlendirici()({ method: 'GET', url, headers: { host } }, res);
      expect(yanit.durum).toBe(400);
    }
  });

  test('SUNUCU_ALAN_ADI verilmişse Host yerine o kullanılır (kötü Host bile yönlendirmeyi etkilemez)', async () => {
    const h = yonlendirici({ alanAdi: 'site.ornek.com' });
    const res = await request(h).get('/a').set('Host', 'evil.com');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('https://site.ornek.com:8443/a');
  });

  test('geçersiz alan adı kurulurken hata verir', () => {
    expect(() => yonlendirici({ alanAdi: 'kötü alan/adı' })).toThrow(/SUNUCU_ALAN_ADI/);
    expect(() => yonlendirici({ alanAdi: 'ornek.com:80' })).toThrow(/SUNUCU_ALAN_ADI/);
  });

  test('yönlendirme ve hata yanıtlarında temel güvenlik başlıkları vardır', async () => {
    for (const host of ['ornek.com', 'a b']) {
      const res = await request(yonlendirici()).get('/').set('Host', host);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['x-frame-options']).toBe('DENY');
    }
  });
});
