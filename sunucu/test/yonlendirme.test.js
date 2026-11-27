// @ts-check
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { disPortCoz, yonlendiriciOlustur } from '../src/yonlendirme.js';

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

  test('SUNUCU_ALAN_ADI IPv6: parantezli ve parantezsiz biçim aynı Location üretir', async () => {
    for (const alanAdi of ['2001:db8::1', '[2001:db8::1]']) {
      const res = await request(yonlendirici({ alanAdi })).get('/a?b=1').set('Host', 'evil.com');
      expect(res.status).toBe(301);
      expect(res.headers.location).toBe('https://[2001:db8::1]:8443/a?b=1');
    }
    const v443 = await request(yonlendirici({ alanAdi: '::1', httpsPort: 443 })).get('/').set('Host', 'x.com');
    expect(v443.headers.location).toBe('https://[::1]/');
  });

  test('geçersiz IPv6 SUNUCU_ALAN_ADI hata verir', () => {
    for (const alanAdi of ['2001:db8::g', '[2001:db8::1', ':::', '1:2:3:4:5:6:7:8:9', '[::1]:80']) {
      expect(() => yonlendirici({ alanAdi })).toThrow(/SUNUCU_ALAN_ADI/);
    }
  });

  test('301 yanıtı önbelleğe alınmaz', async () => {
    const res = await request(yonlendirici()).get('/x').set('Host', 'ornek.com');
    expect(res.status).toBe(301);
    expect(res.headers['cache-control']).toBe('no-store');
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

describe('disPortCoz', () => {
  test('boşsa varsayılan port kullanılır', () => {
    expect(disPortCoz(undefined, 8443)).toBe(8443);
    expect(disPortCoz('', 8443)).toBe(8443);
    expect(disPortCoz('  ', 8443)).toBe(8443);
  });

  test('1-65535 arası tamsayı kabul edilir', () => {
    expect(disPortCoz('443', 8443)).toBe(443);
    expect(disPortCoz('18443', 8443)).toBe(18443);
    expect(disPortCoz('65535', 8443)).toBe(65535);
    expect(disPortCoz('1', 8443)).toBe(1);
  });

  test.each(['0', '65536', '-1', '80.5', 'abc', '8e3', '0x50', '443 80'])('geçersiz değer (%s) Türkçe hata verir', (deger) => {
    expect(() => disPortCoz(deger, 8443)).toThrow(/HTTPS_DIS_PORT/);
  });
});
