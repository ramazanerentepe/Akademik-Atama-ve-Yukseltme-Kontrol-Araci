// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { etiket } from '../hesap/etiketler.js';
import { el, yerlestir } from '../yardimcilar.js';
import { cerceveyiBagla } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { sayisalDuzenleyiciOlustur } from './sayisalDuzenleyici.js';
import { guncelleyiciOlustur, veriDeposuOlustur } from './veriDeposu.js';

/** @param {any} tavan */
function kapsamMetni(tavan) {
  return `Kapsam: ${JSON.stringify(tavan.kapsam)}${tavan.kadro ? ` · Kadro: ${etiket('kadro', tavan.kadro)}` : ''}`;
}

/**
 * Tavanlar: her tavanın sayısal parametreleri ayrı bir kartta düzenlenir.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const depo = veriDeposuOlustur('admin-kural-seti', '/api/admin/kural-seti');
  const guncelle = guncelleyiciOlustur(depo, baglam.bildir);
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));
  /** @type {Map<number, { tavan: any, duzenleyici: ReturnType<typeof sayisalDuzenleyiciOlustur>, aciklama: HTMLElement, kapsam: HTMLElement }>} */
  let kartlar = new Map();

  /** @param {any} tavan */
  function kartOlustur(tavan) {
    const kayit = /** @type {any} */ ({ tavan });
    kayit.duzenleyici = sayisalDuzenleyiciOlustur({
      deger: tavan.parametreler,
      etiketOnEki: `Tavan ${tavan.id}`,
      kaydedilmemis: baglam?.kaydedilmemis,
      onKaydet: (parametreler) => guncelle(`/api/admin/tavanlar/${kayit.tavan.id}`, { parametreler }),
    });
    kayit.aciklama = el('p', { sinif: 'kucuk', metin: tavan.aciklama ?? '', hidden: !tavan.aciklama });
    kayit.kapsam = el('p', { sinif: 'kucuk soluk', metin: kapsamMetni(tavan) });
    kayit.oge = el(
      'section',
      { sinif: 'kart kart--sikisik yigin yigin--dar', 'aria-label': `Tavan ${tavan.id}` },
      el('h2', { sinif: 'baslik-4', metin: tavan.tip }),
      kayit.aciklama,
      kayit.kapsam,
      kayit.duzenleyici.oge,
    );
    return kayit;
  }

  cerceveyiBagla(depo, (veri) => {
    const tavanlar = veri.tavanlar ?? [];
    const ayni = tavanlar.length === kartlar.size && tavanlar.every((/** @type {any} */ t) => kartlar.has(t.id));
    if (ayni) {
      for (const t of tavanlar) {
        const kart = /** @type {any} */ (kartlar.get(t.id));
        kart.tavan = t;
        kart.aciklama.textContent = t.aciklama ?? '';
        kart.aciklama.hidden = !t.aciklama;
        kart.kapsam.textContent = kapsamMetni(t);
        kart.duzenleyici.guncelle(t.parametreler);
      }
      return;
    }
    kartlar.forEach((k) => k.duzenleyici.yokEt());
    kartlar = new Map(tavanlar.map((/** @type {any} */ t) => [t.id, kartOlustur(t)]));
    yerlestir(
      icerik,
      ...[...kartlar.values()].map((k) => /** @type {any} */ (k).oge),
      tavanlar.length === 0 ? el('p', { sinif: 'soluk', metin: 'Tavan yok.' }) : null,
    );
  });
  depo.dinle();
  const hazir = depo.yukle();
  return { depo, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
