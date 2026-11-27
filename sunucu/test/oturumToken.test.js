// @ts-check
import { describe, expect, test } from 'vitest';
import jwt from 'jsonwebtoken';
import { oturumTokeniUret } from '../src/servisler/oturumToken.js';

const ayarlar = { jwtGizli: 'test-gizli', jwtSure: '1h' };

describe('oturumTokeniUret', () => {
  test('sv alanını oturum sürümünden yazar (0 dahil)', () => {
    const yuk = /** @type {any} */ (jwt.verify(oturumTokeniUret(ayarlar, { id: 1, eposta: 'a@x.com', oturumSurumu: 0 }), 'test-gizli'));
    expect(yuk).toMatchObject({ sub: 1, eposta: 'a@x.com', sv: 0 });
  });

  test.each([[undefined], [null], ['1'], [1.5], [NaN]])('oturumSurumu %s ise hata fırlatır', (surum) => {
    expect(() => oturumTokeniUret(ayarlar, /** @type {any} */ ({ id: 1, eposta: 'a@x.com', oturumSurumu: surum }))).toThrow('oturumSurumu eksik');
  });
});
