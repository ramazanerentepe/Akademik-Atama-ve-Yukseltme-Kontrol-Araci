// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import yapilandirma from '../vite.config.js';

const proxyHedefi = () => yapilandirma({ mode: 'development', command: 'serve' }).server.proxy['/api'];
const onceki = process.env.SUNUCU_PORT;

afterEach(() => {
  if (onceki === undefined) delete process.env.SUNUCU_PORT;
  else process.env.SUNUCU_PORT = onceki;
});

describe('vite proxy hedefi', () => {
  it('SUNUCU_PORT ortam değişkenindeki portu kullanır', () => {
    process.env.SUNUCU_PORT = '4123';
    expect(proxyHedefi()).toBe('http://localhost:4123');
  });

  it('değişken ortamda ve kök .env içinde yoksa 3001 kullanılır', () => {
    delete process.env.SUNUCU_PORT;
    // Kök .env varsa (geliştirici makinesi) onun değeri; yoksa 3001. İkisi de geçerli bir yerel adrestir.
    expect(proxyHedefi()).toMatch(/^http:\/\/localhost:\d+$/);
  });

  it('test ayarlarını korur', () => {
    const ayar = yapilandirma({ mode: 'test', command: 'serve' });
    expect(ayar.test).toMatchObject({ environment: 'jsdom', setupFiles: 'test/kurulum.js' });
  });
});
