// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { etiket } from '../hesap/etiketler.js';
import { el, kimlikUret } from '../yardimcilar.js';
import { cerceveyiBagla, formAlani } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { sayisalDuzenleyiciOlustur } from './sayisalDuzenleyici.js';
import { guncelleyiciOlustur, veriDeposuOlustur } from './veriDeposu.js';
import { hataMetni } from './yardimcilar.js';

const KADROLAR = ['DR_OGR_UYESI', 'DR_OGR_YENIDEN', 'DOCENT', 'PROFESOR'];
const ALANLAR = ['MUH', 'MIM_SOS_SAG'];
const EN_DERIN = 3;

/**
 * Seçili kadro ve alana ait koşulları sıra numarasına göre, alt koşullar üst koşulunun altında olacak biçimde dizer.
 * @param {any[]} kosullar
 * @param {string} kadro
 * @param {string} alan
 * @returns {{ kosul: any, derinlik: number }[]}
 */
export function agacSirala(kosullar, kadro, alan) {
  const liste = kosullar.filter((k) => k.kadro === kadro && (k.temelAlan == null || k.temelAlan === alan));
  const idler = new Set(liste.map((k) => k.id));
  const sirala = (/** @type {any} */ a, /** @type {any} */ b) => a.sira - b.sira || a.id - b.id;
  /** @type {Map<number, any[]>} */
  const cocuklar = new Map();
  for (const k of liste) {
    if (k.ustKosulId != null && idler.has(k.ustKosulId)) {
      cocuklar.set(k.ustKosulId, [...(cocuklar.get(k.ustKosulId) ?? []), k]);
    }
  }
  /** @type {{ kosul: any, derinlik: number }[]} */
  const sonuc = [];
  const ekle = (/** @type {any} */ k, /** @type {number} */ derinlik) => {
    sonuc.push({ kosul: k, derinlik });
    (cocuklar.get(k.id) ?? []).sort(sirala).forEach((c) => ekle(c, derinlik + 1));
  };
  liste
    .filter((k) => k.ustKosulId == null || !idler.has(k.ustKosulId))
    .sort(sirala)
    .forEach((k) => ekle(k, 0));
  return sonuc;
}

/**
 * Bir koşulun kartı: sayısal parametreler ve ileti şablonu ayrı ayrı kaydedilir.
 * @param {any} ilkKosul
 * @param {number} derinlik
 * @param {{ guncelle: (yol: string, govde: unknown) => Promise<unknown>, kaydedilmemis: import('./duzen.js').KaydedilmemisDeposu }} bag
 */
function kosulKarti(ilkKosul, derinlik, { guncelle, kaydedilmemis }) {
  let kosul = ilkKosul;
  const ad = `Koşul ${kosul.id}`;
  const isaret = kimlikUret('sablon');
  /** @type {string | null} */
  let sablon = null;
  let bekliyor = false;

  const duzenleyici = sayisalDuzenleyiciOlustur({
    deger: kosul.parametreler,
    etiketOnEki: ad,
    kaydedilmemis,
    onKaydet: (parametreler) => guncelle(`/api/admin/kosullar/${kosul.id}`, { parametreler }),
  });
  const hataAlani = el('div', { hidden: true });
  const sablonAlani = formAlani({
    etiket: 'Mesaj şablonu',
    cokSatir: true,
    ozellikler: { maxlength: 255, rows: 2, 'aria-label': `${ad} mesaj şablonu` },
  });
  sablonAlani.girdi.value = kosul.mesajSablonu ?? '';
  const sablonDugmesi = /** @type {HTMLButtonElement} */ (
    el('button', {
      type: 'button',
      sinif: 'dugme dugme--cerceveli dugme--kucuk',
      'aria-label': `${ad} şablonu kaydet`,
      metin: 'Şablonu kaydet',
      disabled: true,
      onClick: sablonuKaydet,
    })
  );
  sablonAlani.girdi.addEventListener('input', () => {
    sablon = sablonAlani.girdi.value;
    durumuGuncelle();
  });

  /** @param {string} metin */
  function hataGoster(metin) {
    hataAlani.replaceChildren(...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin })] : []));
    hataAlani.hidden = !metin;
  }

  function durumuGuncelle() {
    const degisti = sablon !== null && sablon !== (kosul.mesajSablonu ?? '');
    sablonDugmesi.disabled = sablon === null || sablon === kosul.mesajSablonu || bekliyor;
    kaydedilmemis.isaretle(isaret, degisti ? `${ad} mesaj şablonu: kaydedilmemiş düzenleme var` : null);
  }

  async function sablonuKaydet() {
    if (bekliyor || sablon === null) return;
    bekliyor = true;
    durumuGuncelle();
    try {
      await guncelle(`/api/admin/kosullar/${kosul.id}`, { mesajSablonu: sablon });
      hataGoster('');
    } catch (err) {
      hataGoster(hataMetni(err));
    } finally {
      bekliyor = false;
      sablon = null;
      sablonAlani.girdi.value = kosul.mesajSablonu ?? '';
      durumuGuncelle();
    }
  }

  const baslik = el('h2', { sinif: 'baslik-4' });
  const aciklama = el('p', { sinif: 'kucuk' });
  function metinleriYaz() {
    baslik.textContent = `${kosul.maddeNo ? `Madde ${kosul.maddeNo} · ` : ''}${kosul.tip}`;
    aciklama.textContent = kosul.aciklama ?? '';
    aciklama.hidden = !kosul.aciklama;
  }
  metinleriYaz();

  const oge = el(
    'section',
    {
      sinif: 'kart kart--sikisik yigin yigin--dar kosul-karti',
      'aria-label': ad,
      veri: { derinlik: String(Math.min(derinlik, EN_DERIN)), kosul: String(kosul.id) },
    },
    baslik,
    aciklama,
    hataAlani,
    duzenleyici.oge,
    el('div', { sinif: 'kosul-sablonu' }, sablonAlani.kap, sablonDugmesi),
  );

  return {
    oge,
    /** @param {any} yeni */
    guncelle(yeni) {
      kosul = yeni;
      metinleriYaz();
      duzenleyici.guncelle(kosul.parametreler);
      if (sablon === null) sablonAlani.girdi.value = kosul.mesajSablonu ?? '';
      durumuGuncelle();
    },
    yokEt() {
      duzenleyici.yokEt();
      kaydedilmemis.isaretle(isaret, null);
    },
  };
}

/**
 * Koşullar: seçilen kadro ve temel alanın koşulları ağaç sırasıyla; eşik değerleri ve ileti şablonları düzenlenir.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const depo = veriDeposuOlustur('admin-kural-seti', '/api/admin/kural-seti');
  const guncelle = guncelleyiciOlustur(depo, baglam.bildir);
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));

  /** @param {string} etiketMetni @param {string} sozluk @param {string[]} secenekListesi */
  function secim(etiketMetni, sozluk, secenekListesi) {
    const alan = formAlani({ etiket: etiketMetni });
    const secici = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        { id: alan.girdi.id, sinif: 'alan__girdi' },
        secenekListesi.map((d) => el('option', { value: d, metin: etiket(/** @type {any} */ (sozluk), d) })),
      )
    );
    alan.girdi.replaceWith(secici);
    secici.addEventListener('change', listele);
    return { kap: alan.kap, secici };
  }
  const kadro = secim('Kadro', 'kadro', KADROLAR);
  const temelAlan = secim('Temel alan', 'temelAlan', ALANLAR);
  const liste = el('div', { sinif: 'yigin' });
  icerik.replaceChildren(el('div', { sinif: 'admin-secimler' }, kadro.kap, temelAlan.kap), liste);

  /** @type {any[]} */
  let kosullar = [];
  /** @type {Map<number, ReturnType<typeof kosulKarti>>} */
  let kartlar = new Map();
  let imza = '';

  function listele() {
    const satirlar = agacSirala(kosullar, kadro.secici.value, temelAlan.secici.value);
    const yeniImza = JSON.stringify([kadro.secici.value, temelAlan.secici.value, satirlar.map((s) => [s.kosul.id, s.derinlik])]);
    if (yeniImza === imza) {
      for (const { kosul } of satirlar) kartlar.get(kosul.id)?.guncelle(kosul);
      return;
    }
    imza = yeniImza;
    kartlar.forEach((k) => k.yokEt());
    kartlar = new Map();
    for (const { kosul, derinlik } of satirlar) {
      kartlar.set(kosul.id, kosulKarti(kosul, derinlik, { guncelle, kaydedilmemis: /** @type {any} */ (baglam).kaydedilmemis }));
    }
    liste.replaceChildren(
      ...(satirlar.length === 0 ? [el('p', { sinif: 'soluk', metin: 'Bu seçim için koşul yok.' })] : []),
      ...[...kartlar.values()].map((k) => k.oge),
    );
  }

  cerceveyiBagla(depo, (veri) => {
    kosullar = veri.kosullar ?? [];
    listele();
  });
  depo.dinle();
  const hazir = depo.yukle();
  return { depo, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
