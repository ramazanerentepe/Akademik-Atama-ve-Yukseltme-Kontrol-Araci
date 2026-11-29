// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el, kimlikUret } from '../yardimcilar.js';
import { cerceveyiBagla, formAlani } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { sayisalDuzenleyiciOlustur, sayisalParametreVarMi } from './sayisalDuzenleyici.js';
import { guncelleyiciOlustur, veriDeposuOlustur } from './veriDeposu.js';
import { hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

/** @param {unknown} metin */
const kucukHarf = (metin) => String(metin ?? '').toLocaleLowerCase('tr-TR');

/**
 * @typedef {(yol: string, govde: unknown, method?: string) => Promise<unknown>} Guncelleyici
 * @typedef {(metin: string) => void} HataBildir
 */

/**
 * Puan hücresi: Enter kaydeder, odak kaybı da değişmişse kaydeder, Escape vazgeçirir; hata olursa eski değere
 * döner. Kayıt sürerken alan salt okunurdur ve ikinci kayıt gönderilmez.
 * @param {any} tur
 * @param {any} ilkSecenek
 * @param {Guncelleyici} guncelle
 * @param {HataBildir} hataBildir
 */
function puanHucresi(tur, ilkSecenek, guncelle, hataBildir) {
  let secenek = ilkSecenek;
  /** @type {string | null} */
  let girdi = null;
  let bekliyor = false;
  const girdiOgesi = /** @type {HTMLInputElement} */ (
    el('input', {
      sinif: 'alan__girdi',
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      'aria-label': `${tur.kod} ${secenek.etiket} puanı`,
      value: sayiYaz(secenek.puan),
      onInput: () => {
        girdi = girdiOgesi.value;
      },
      onKeydown: (/** @type {KeyboardEvent} */ olay) => {
        if (olay.key === 'Enter') {
          olay.preventDefault();
          kaydet();
        } else if (olay.key === 'Escape') {
          girdi = null;
          girdiOgesi.value = sayiYaz(secenek.puan);
        }
      },
      onBlur: () => kaydet(),
    })
  );

  function sifirla() {
    girdi = null;
    girdiOgesi.value = sayiYaz(secenek.puan);
  }

  async function kaydet() {
    if (bekliyor || girdi === null) return;
    const puan = sayiCoz(girdi);
    if (puan === null) {
      hataBildir(`${tur.kod} ${secenek.etiket}: geçerli bir puan girin`);
      sifirla();
      return;
    }
    if (puan === secenek.puan) {
      sifirla();
      return;
    }
    bekliyor = true;
    girdiOgesi.readOnly = true;
    try {
      await guncelle(`/api/admin/puan-secenekleri/${secenek.id}`, { puan });
      hataBildir('');
    } catch (err) {
      hataBildir(`${tur.kod} ${secenek.etiket}: ${hataMetni(err)}`);
    } finally {
      bekliyor = false;
      girdiOgesi.readOnly = false;
      sifirla();
    }
  }

  return {
    oge: el('div', { sinif: 'alan__kutu admin-sayi-girdisi' }, girdiOgesi),
    /** @param {any} yeni */
    guncelle(yeni) {
      secenek = yeni;
      if (girdi === null) girdiOgesi.value = sayiYaz(secenek.puan);
    },
  };
}

/**
 * Bir faaliyet türünün satırları: her seçenek bir satır; ilk satırda kod, ad, aktif anahtarı ve (varsa)
 * yöntem parametreleri düğmesi. Parametre paneli açıldığında düzenleyici oluşturulur, kapanınca kaldırılır.
 * @param {any} ilkTur
 * @param {{ guncelle: Guncelleyici, hataBildir: HataBildir, kaydedilmemis: import('./duzen.js').KaydedilmemisDeposu }} bag
 */
function turBileseni(ilkTur, { guncelle, hataBildir, kaydedilmemis }) {
  let tur = ilkTur;
  const secenekler = tur.secenekler ?? [];
  const parametreVar = sayisalParametreVarMi(tur.yontemParametreleri);
  /** @type {Map<number, ReturnType<typeof puanHucresi>>} */
  const hucreler = new Map();
  let acik = false;
  let gorunur = true;
  /** @type {ReturnType<typeof sayisalDuzenleyiciOlustur> | null} */
  let duzenleyici = null;

  const anahtar = /** @type {HTMLInputElement} */ (
    el('input', {
      type: 'checkbox',
      role: 'switch',
      sinif: 'anahtar',
      'aria-label': `${tur.kod} aktif`,
      checked: Boolean(tur.aktif),
      onChange: async () => {
        anahtar.disabled = true;
        try {
          await guncelle(`/api/admin/faaliyet-turleri/${tur.id}`, { aktif: anahtar.checked });
          hataBildir('');
        } catch (err) {
          hataBildir(`${tur.kod}: ${hataMetni(err)}`);
        } finally {
          anahtar.disabled = false;
          anahtar.checked = Boolean(tur.aktif);
        }
      },
    })
  );

  const panelKimligi = kimlikUret('parametreler');
  const panelHucresi = el('td', { colspan: 6, role: 'cell' });
  const panelSatiri = el('tr', { sinif: 'admin-parametre-satiri', id: panelKimligi, role: 'row', hidden: true }, panelHucresi);
  const parametreDugmesi = parametreVar
    ? el('button', {
        type: 'button',
        sinif: 'dugme dugme--kucuk dugme--cerceveli',
        'aria-expanded': 'false',
        'aria-controls': panelKimligi,
        'aria-label': `${tur.kod} parametreleri`,
        metin: 'Parametreler',
        onClick: () => panelAyarla(!acik),
      })
    : null;

  /** @param {boolean} yeni */
  function panelAyarla(yeni) {
    acik = yeni;
    parametreDugmesi?.setAttribute('aria-expanded', String(acik));
    if (acik && !duzenleyici) {
      duzenleyici = sayisalDuzenleyiciOlustur({
        deger: tur.yontemParametreleri,
        etiketOnEki: tur.kod,
        kaydedilmemis,
        onKaydet: (yontemParametreleri) => guncelle(`/api/admin/faaliyet-turleri/${tur.id}`, { yontemParametreleri }),
      });
      panelHucresi.replaceChildren(duzenleyici.oge);
    } else if (!acik && duzenleyici) {
      duzenleyici.yokEt();
      duzenleyici = null;
      panelHucresi.replaceChildren();
    }
    panelSatiri.hidden = !(acik && gorunur);
  }

  const satirlar = (secenekler.length > 0 ? secenekler : [null]).map((/** @type {any} */ secenek, /** @type {number} */ i) => {
    const ilk = i === 0;
    let puan = null;
    if (secenek) {
      const hucre = puanHucresi(tur, secenek, guncelle, hataBildir);
      hucreler.set(secenek.id, hucre);
      puan = hucre.oge;
    }
    const bos = (/** @type {boolean} */ dolu) => (dolu ? '' : ' admin-bos-hucre');
    return el(
      'tr',
      { role: 'row' },
      el('td', { role: 'cell', sinif: `kalin admin-kod${bos(ilk)}`, metin: ilk ? tur.kod : '' }),
      el('td', { role: 'cell', sinif: `admin-tur-adi${bos(ilk)}`, metin: ilk ? tur.ad : '' }),
      el('td', { role: 'cell', 'data-etiket': 'Seçenek', metin: secenek ? secenek.etiket : '—' }),
      el('td', { role: 'cell', sinif: `admin-orta${bos(Boolean(secenek))}`, 'data-etiket': secenek ? 'Puan' : null }, puan),
      el('td', { role: 'cell', sinif: `admin-orta${bos(ilk)}`, 'data-etiket': ilk ? 'Aktif' : null }, ilk ? anahtar : null),
      el('td', { role: 'cell', sinif: `admin-orta${bos(ilk && parametreVar)}` }, ilk ? parametreDugmesi : null),
    );
  });

  function pasifIsaretle() {
    satirlar.forEach((s) => s.classList.toggle('admin-pasif', !tur.aktif));
  }
  pasifIsaretle();

  return {
    satirlar: [...satirlar, panelSatiri],
    get tur() {
      return tur;
    },
    /** @param {any} yeni */
    guncelle(yeni) {
      tur = yeni;
      for (const s of yeni.secenekler ?? []) hucreler.get(s.id)?.guncelle(s);
      if (!anahtar.disabled) anahtar.checked = Boolean(tur.aktif);
      pasifIsaretle();
      duzenleyici?.guncelle(tur.yontemParametreleri);
    },
    /** @param {boolean} yeni */
    gorunurYap(yeni) {
      gorunur = yeni;
      satirlar.forEach((s) => {
        s.hidden = !gorunur;
      });
      panelSatiri.hidden = !(acik && gorunur);
    },
    yokEt() {
      duzenleyici?.yokEt();
    },
  };
}

/**
 * Yapı imzası: kategoriler, türlerin sırası, seçenekleri ve parametre varlığı. İmza değişmezse bileşenler
 * yerinde güncellenir (girilen değerler, açık paneller ve odak korunur).
 * @param {any} veri
 */
function yapiImzasi(veri) {
  return JSON.stringify([
    (veri.kategoriler ?? []).map((/** @type {any} */ k) => [k.kod, k.ad, k.sira]),
    (veri.faaliyetTurleri ?? []).map((/** @type {any} */ t) => [
      t.id, t.kod, t.ad, t.kategori, t.sira, (t.secenekler ?? []).map((/** @type {any} */ s) => [s.id, s.etiket]),
      sayisalParametreVarMi(t.yontemParametreleri),
    ]),
  ]);
}

/**
 * Puanlar: faaliyet türlerinin puanları, aktiflik durumu ve yöntem parametreleri; kod ya da ada göre arama.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const depo = veriDeposuOlustur('admin-kural-seti', '/api/admin/kural-seti');
  const guncelle = guncelleyiciOlustur(depo, baglam.bildir);
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));

  const arama = formAlani({ etiket: 'Kod ya da ad ile ara', tur: 'search', ozellikler: { autocomplete: 'off' } });
  arama.kap.classList.add('admin-arama');
  const hataAlani = el('div', { hidden: true });
  const bosMetin = el('p', { sinif: 'soluk', metin: 'Eşleşen faaliyet türü yok.', role: 'status', hidden: true });
  const gruplar = el('div', { sinif: 'yigin yigin--genis' });
  icerik.replaceChildren(arama.kap, hataAlani, bosMetin, gruplar);

  /** @param {string} metin */
  function hataBildir(metin) {
    hataAlani.replaceChildren(
      ...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin, onKapat: () => hataBildir('') })] : []),
    );
    hataAlani.hidden = !metin;
  }

  /** @type {Map<number, ReturnType<typeof turBileseni>>} */
  let bilesenler = new Map();
  /** @type {{ oge: HTMLElement, turler: ReturnType<typeof turBileseni>[] }[]} */
  let bolumler = [];
  let imza = '';

  function suz() {
    const aranan = kucukHarf(arama.girdi.value.trim());
    let toplam = 0;
    for (const bolum of bolumler) {
      let gorunen = 0;
      for (const b of bolum.turler) {
        const eslesir = !aranan || kucukHarf(b.tur.kod).includes(aranan) || kucukHarf(b.tur.ad).includes(aranan);
        b.gorunurYap(eslesir);
        if (eslesir) gorunen += 1;
      }
      bolum.oge.hidden = gorunen === 0;
      toplam += gorunen;
    }
    bosMetin.hidden = toplam > 0;
  }
  arama.girdi.addEventListener('input', suz);

  /** @param {any} veri */
  function kur(veri) {
    bilesenler.forEach((b) => b.yokEt());
    bilesenler = new Map();
    const kategoriler = [...(veri.kategoriler ?? [])].sort((a, b) => a.sira - b.sira);
    const turler = [...(veri.faaliyetTurleri ?? [])].sort((a, b) => a.sira - b.sira);
    bolumler = kategoriler
      .map((k) => {
        const grup = turler.filter((t) => t.kategori === k.kod).map((t) => {
          const b = turBileseni(t, { guncelle, hataBildir, kaydedilmemis: baglam.kaydedilmemis });
          bilesenler.set(t.id, b);
          return b;
        });
        const baslikKimligi = kimlikUret('kategori');
        const oge = el(
          'section',
          { 'aria-labelledby': baslikKimligi },
          el('h2', { sinif: 'baslik-3 admin-bolum-basligi', id: baslikKimligi, metin: `${k.kod} · ${k.ad}` }),
          el(
            'div',
            { sinif: 'admin-tablo-kap' },
            el(
              'table',
              { sinif: 'tablo tablo--yigin', role: 'table', 'aria-label': `${k.kod} puanları` },
              el(
                'thead',
                { role: 'rowgroup' },
                el(
                  'tr',
                  { role: 'row' },
                  ['Kod', 'Ad', 'Seçenek', 'Puan', 'Aktif'].map((ad) => el('th', { scope: 'col', role: 'columnheader', metin: ad })),
                  el('th', { scope: 'col', role: 'columnheader' }, el('span', { sinif: 'gorunmez', metin: 'Parametreler' })),
                ),
              ),
              el('tbody', { role: 'rowgroup' }, grup.flatMap((b) => b.satirlar)),
            ),
          ),
        );
        return { oge, turler: grup };
      })
      .filter((b) => b.turler.length > 0);
    gruplar.replaceChildren(...bolumler.map((b) => b.oge));
    suz();
  }

  cerceveyiBagla(depo, (veri) => {
    const yeniImza = yapiImzasi(veri);
    if (yeniImza !== imza) {
      imza = yeniImza;
      kur(veri);
      return;
    }
    for (const t of veri.faaliyetTurleri ?? []) bilesenler.get(t.id)?.guncelle(t);
    suz();
  });
  depo.dinle();
  const hazir = depo.yukle();
  return { depo, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
