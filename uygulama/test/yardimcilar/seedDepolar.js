// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bellekDepolar } from './bellekDepolar.js';

const SEED_KLASORU = resolve(dirname(fileURLToPath(import.meta.url)), './seed');

/** Veritabanında `@updatedAt` doldurur; testlerde sabit bir an kullanılır. */
const SEED_GUNCELLENME = new Date('2026-11-25T00:00:00.000Z');

/**
 * Seed klasöründen bir JSON dosyası okur. Dosya yoksa varsayılan döner.
 * @param {string} ad dosya adı (ör. 'tablo1.json')
 * @param {any} [varsayilan]
 * @returns {any}
 */
export function seedOku(ad, varsayilan) {
  const yol = resolve(SEED_KLASORU, ad);
  if (!existsSync(yol)) {
    if (varsayilan === undefined) throw new Error(`Seed dosyası bulunamadı: ${ad}`);
    return varsayilan;
  }
  return JSON.parse(readFileSync(yol, 'utf8'));
}

/**
 * Tüm seed JSON'larını okuyup id atayarak `bellekDepolar` kurar. Henüz olmayan
 * dosyalar boş dizi sayılır. Satır biçimi `kuralSetiSatirlari()` çıktısıdır.
 * `ek` verilirse üst düzey alanları ezer (ör. `{ adminler: [...] }`).
 * @param {Object<string, any>} [ek]
 * @returns {ReturnType<typeof bellekDepolar>}
 */
export function seedDepolar(ek = {}) {
  const { kuralSeti, kategoriler } = seedOku('kural-seti.json');
  const kuralSetiId = kuralSeti.id;
  /** @param {any[]} dizi */
  const idAta = (dizi) => dizi.map((satir, i) => ({ id: i + 1, kuralSetiId, ...satir }));

  let secenekId = 0;
  const faaliyetTurleri = seedOku('tablo1.json', []).map((/** @type {any} */ tur, /** @type {number} */ i) => {
    const id = i + 1;
    return {
      id,
      kuralSetiId,
      aktif: true,
      ...tur,
      secenekler: (tur.secenekler ?? []).map((/** @type {any} */ s, /** @type {number} */ j) => ({
        id: ++secenekId,
        faaliyetTuruId: id,
        sira: j + 1,
        ...s,
      })),
    };
  });

  return bellekDepolar({
    kuralSeti: { ...kuralSeti, yururlukTarihi: new Date(kuralSeti.yururlukTarihi), guncellenmeTarihi: SEED_GUNCELLENME },
    adminler: [{ id: 1, adSoyad: 'Test Admin', eposta: 'admin@x.com', sifreHash: 'x', aktif: true, oturumSurumu: 0 }],
    kategoriler: idAta(kategoriler),
    faaliyetTurleri,
    yazarCarpanlari: idAta(seedOku('ek1.json', [])),
    tavanlar: idAta(seedOku('tavanlar.json', [])),
    kosullar: idAta(seedOku('kosullar.json', [])),
    baslicaEserKurallari: idAta(seedOku('baslica-eser.json', [])),
    ...ek,
  });
}
