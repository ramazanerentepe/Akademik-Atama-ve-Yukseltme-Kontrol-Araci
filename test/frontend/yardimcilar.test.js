// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it } from 'vitest';
import { el, ikon, sayiMetni, tarihYaz } from '../../frontend/js/yardimcilar.js';

describe('tarihYaz', () => {
  it("'YYYY-MM-DD' metnini parçalarından GG.AA.YYYY yapar", () => {
    expect(tarihYaz('2022-01-01')).toBe('01.01.2022');
    expect(tarihYaz('2027-12-31')).toBe('31.12.2027');
  });

  it('ISO tarih-saat metnini yerel saate çevirip yerel tarihi yazar', () => {
    const metin = '2026-11-25T22:30:00Z';
    const an = new Date(metin);
    const iki = (n) => String(n).padStart(2, '0');
    expect(tarihYaz(metin)).toBe(`${iki(an.getDate())}.${iki(an.getMonth() + 1)}.${an.getFullYear()}`);
  });

  it('boş ya da tanınmayan girdide boş metin döner', () => {
    for (const g of ['', null, undefined, 'dün', 'Tarihsiz']) expect(tarihYaz(g)).toBe('');
  });
});

describe('sayiMetni', () => {
  it('en çok 2 ondalık, virgüllü yazar', () => {
    expect(sayiMetni(118.5)).toBe('118,5');
    expect(sayiMetni(24)).toBe('24');
    expect(sayiMetni(1.005)).toBe('1,01');
    expect(sayiMetni(2 / 3)).toBe('0,67');
  });
});

describe('el', () => {
  it('kullanıcı metnini HTML olarak yorumlamaz', () => {
    const oge = el('p', { metin: '<img src=x onerror=alert(1)>' });
    expect(oge.querySelector('img')).toBeNull();
    expect(oge.textContent).toBe('<img src=x onerror=alert(1)>');
    const ic = el('div', null, '<b>kalın</b>', 3);
    expect(ic.querySelector('b')).toBeNull();
    expect(ic.textContent).toBe('<b>kalın</b>3');
  });

  it('öznitelik, dinleyici ve boş değerleri işler', () => {
    let tiklandi = 0;
    const d = el('button', { sinif: 'dugme', disabled: false, hidden: true, 'aria-pressed': 'true', onClick: () => (tiklandi += 1) }, 'A', null, false);
    expect(d.className).toBe('dugme');
    expect(d.hasAttribute('disabled')).toBe(false);
    expect(d.hidden).toBe(true);
    expect(d.getAttribute('aria-pressed')).toBe('true');
    d.click();
    expect(tiklandi).toBe(1);
    expect(d.textContent).toBe('A');
  });

  it('satır içi stil özniteliğini reddeder (CSP)', () => {
    expect(() => el('div', { style: 'color:red' })).toThrow(/Satır içi stil/);
  });

  it('ikon sprite sembolüne başvurur ve ekran okuyucudan gizlidir', () => {
    const i = ikon('kilit');
    expect(i.getAttribute('aria-hidden')).toBe('true');
    expect(i.querySelector('use').getAttribute('href')).toBe('/img/ikonlar.svg#kilit');
  });
});
