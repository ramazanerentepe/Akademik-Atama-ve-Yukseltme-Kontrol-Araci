// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Yerleşik replaceChildren/append/prepend/after/before false ve null'ı "false"/"null" METNİ olarak yazar.
// Koşullu çocuklar (kosul && el(...), kosul ? el(...) : null) bu yöntemlere doğrudan verilmemeli;
// yardimcilar.js'deki yerlestir() ya da el() kullanılmalı.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { el, yerlestir } from '../../frontend/js/yardimcilar.js';

const kok = fileURLToPath(new NodeURL('../../frontend/js/', import.meta.url));

function dosyalar(klasor) {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return ad === 'hesaplama' ? [] : dosyalar(yol);
    return ad.endsWith('.js') ? [yol] : [];
  });
}

/** Yerleşik ekleme çağrılarının üst düzey argümanlarını (iç parantezler hariç) döndürür. */
export function eklemeArgumanlari(kaynak) {
  const sonuc = [];
  const re = /\.(replaceChildren|append|prepend|after|before)\(/g;
  let m;
  while ((m = re.exec(kaynak))) {
    let derinlik = 0;
    let dizge = null;
    let gecerli = '';
    const argumanlar = [];
    for (let i = m.index + m[0].length; i < kaynak.length; i++) {
      const c = kaynak[i];
      if (dizge) {
        if (c === '\\') i++;
        else if (c === dizge) dizge = null;
        continue;
      }
      if (c === "'" || c === '"' || c === '`') { dizge = c; continue; }
      if ('([{'.includes(c)) derinlik++;
      if (')]}'.includes(c)) { if (derinlik === 0) break; derinlik--; }
      if (c === ',' && derinlik === 0) { argumanlar.push(gecerli); gecerli = ''; continue; }
      if (derinlik === 0) gecerli += c;
    }
    argumanlar.push(gecerli);
    sonuc.push({ yontem: m[1], satir: kaynak.slice(0, m.index).split('\n').length, argumanlar });
  }
  return sonuc;
}

/** false/null üretebilecek üst düzey argüman: &&, || ya da bir dalı null/false/undefined olan üçlü. */
const tehlikeli = (a) => /&&|\|\|/.test(a) || /\?(?!\.)[^:]*:\s*(null|false|undefined)\b|\?\s*(null|false|undefined)\s*:/.test(a);

describe('DOM ekleme çağrıları', () => {
  it('yerleşik ekleme yöntemlerine koşullu (false/null üretebilen) çocuk verilmez', () => {
    const ihlaller = [];
    for (const dosya of dosyalar(kok)) {
      const kaynak = readFileSync(dosya, 'utf8');
      for (const { yontem, satir, argumanlar } of eklemeArgumanlari(kaynak)) {
        if (argumanlar.some(tehlikeli)) ihlaller.push(`${dosya.slice(kok.length)}:${satir} ${yontem}`);
      }
    }
    expect(ihlaller).toEqual([]);
  });

  it('denetim gerçekten yakalar (denetimin denetimi)', () => {
    const ornek = (kod) => eklemeArgumanlari(kod).some((c) => c.argumanlar.some(tehlikeli));
    expect(ornek('kok.replaceChildren(a, b.length > 0 && el("p"))')).toBe(true);
    expect(ornek('kok.append(x ? el("p") : null)')).toBe(true);
    expect(ornek('kok.append(x ? el("p") : el("span"))')).toBe(false);
    expect(ornek('kok.replaceChildren(el("p", null, a && b))')).toBe(false);
  });

  it('yerlestir false, null ve undefined çocukları atlar, dizileri düzleştirir', () => {
    const kap = el('div', null, 'eski');
    yerlestir(kap, false, null, undefined, el('p', { metin: 'bir' }), [el('p', { metin: 'iki' }), false], 3);
    expect(kap.textContent).toBe('biriki3');
    expect(kap.textContent).not.toMatch(/false|null|undefined/);
  });
});
