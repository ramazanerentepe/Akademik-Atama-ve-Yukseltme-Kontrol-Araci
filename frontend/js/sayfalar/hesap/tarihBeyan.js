// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { ipucuDugmesi } from '../../bilesenler/ipucu.js';
import { beyanAlanlari } from '../../hesap/beyanAlanlari.js';
import { el, kimlikUret, yerlestir } from '../../yardimcilar.js';

/**
 * @param {{ etiketMetni: string, deger: string, zorunlu?: boolean, yardim?: string, onDegis: (deger: string) => void }} p
 */
function tarihAlani({ etiketMetni, deger, zorunlu = false, yardim, onDegis }) {
  const kimlik = kimlikUret('tarih');
  const bugun = new Date().toISOString().split('T')[0];
  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: kimlik,
      type: 'date',
      sinif: 'alan__girdi',
      max: bugun,
      required: zorunlu,
      'aria-describedby': yardim ? `${kimlik}-yardim` : undefined,
      value: deger ?? '',
    })
  );
  girdi.addEventListener('input', () => {
    if (girdi.value && girdi.value > bugun) {
      girdi.value = bugun;
    }
    onDegis(girdi.value);
  });
  girdi.addEventListener('change', () => {
    if (girdi.value && girdi.value > bugun) {
      girdi.value = bugun;
    }
    onDegis(girdi.value);
  });
  return el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik }, etiketMetni, zorunlu && el('span', { sinif: 'alan__zorunlu', 'aria-hidden': 'true', metin: ' *' })),
    el('div', { sinif: 'alan__kutu' }, girdi),
    yardim && el('p', { sinif: 'alan__yardim', id: `${kimlik}-yardim`, metin: yardim }),
  );
}
/**
 * @param {{ kod: string, etiket: string, aciklama: string, tip: 'sayi'|'onay', birim?: string, yardim?: string }} alan
 * @param {any} deger
 * @param {(kod: string, deger: any) => void} onDegis
 */
function beyanAlani(alan, deger, onDegis) {
  const kimlik = kimlikUret(`beyan-${alan.kod}`);
  const yardimKimligi = `${kimlik}-yardim`;
  if (alan.tip === 'onay') {
    const girdi = /** @type {HTMLInputElement} */ (
      el('input', {
        id: kimlik,
        type: 'checkbox',
        role: 'switch',
        sinif: 'anahtar',
        checked: deger === true,
        'aria-describedby': alan.yardim ? yardimKimligi : undefined,
        onChange: () => onDegis(alan.kod, girdi.checked),
      })
    );
    return el(
      'div',
      { role: 'group', 'aria-label': alan.etiket, sinif: 'beyan-onay' },
      el(
        'div',
        { sinif: 'beyan-onay__satir' },
        el('label', { sinif: 'onay beyan-onay__etiket', for: kimlik }, girdi, el('span', { metin: alan.etiket })),
        ipucuDugmesi(alan.etiket, alan.aciklama),
      ),
      alan.yardim && el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: alan.yardim }),
    );
  }

  const yenidenAtamaSuresiMi =
    alan.birim === 'yıl' &&
    (alan.etiket.toLowerCase().includes('son atama') || alan.kod.toLowerCase().includes('sure') || alan.kod.toLowerCase().includes('yil'));

  const gorunenEtiket = yenidenAtamaSuresiMi ? 'Yeniden atama / uzatma süresi (En fazla 4 yıl)' : alan.etiket;

  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: kimlik,
      type: 'number',
      sinif: 'alan__girdi',
      min: yenidenAtamaSuresiMi ? 1 : 0,
      ...(yenidenAtamaSuresiMi ? { max: 4 } : {}),
      step: 'any',
      inputmode: 'decimal',
      'aria-describedby': alan.yardim ? yardimKimligi : undefined,
      value: deger ?? '',
    })
  );

  girdi.addEventListener('input', () => {
    if (girdi.value === '') {
      onDegis(alan.kod, undefined);
      return;
    }
    let sayi = Number(girdi.value);
    if (yenidenAtamaSuresiMi) {
      if (sayi > 4) {
        sayi = 4;
        girdi.value = '4';
      } else if (sayi < 0) {
        sayi = 1;
        girdi.value = '1';
      }
    }
    onDegis(alan.kod, sayi);
  });

  return el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik, metin: gorunenEtiket }),
    el('div', { sinif: 'alan__kutu' }, girdi, alan.birim && el('span', { sinif: 'alan__ek', metin: alan.birim }), ipucuDugmesi(gorunenEtiket, alan.aciklama)),
    alan.yardim && el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: alan.yardim }),
  );
}

/**
 * Adım 2: tarihler (kadroya göre zorunlu olanlar) ve kural setinden çıkarılan beyan alanları.
 * Alanlar kendi değerini tutar; yalnızca kadro, alan ya da kural seti değişirse yeniden kurulur.
 * @param {{ durum: any, veri: any, gonder: (eylem: any) => void }} baglam
 */
export function tarihBeyanAdimi(baglam) {
  const kok = el('div', { sinif: 'yigin yigin--cok-genis' });
  let anahtar = '';

  /** @param {{ durum: any, veri: any, gonder: (eylem: any) => void }} b */
  function kur({ durum, veri, gonder }) {
    const { aday } = durum;
    const adayDegis = (/** @type {Object<string, any>} */ alanlar) => gonder({ tur: 'ADAY_GUNCELLE', alanlar });
    const tarihler = [
      tarihAlani({
        etiketMetni: 'Doktora tarihi',
        zorunlu: true,
        yardim: 'Diplomadaki veya mezuniyet belgesindeki tarih',
        deger: aday.doktoraTarihi,
        onDegis: (doktoraTarihi) => adayDegis({ doktoraTarihi }),
      }),
    ];
    if (aday.kadro === 'PROFESOR') {
      tarihler.push(
        tarihAlani({
          etiketMetni: 'Doçentlik tarihi',
          zorunlu: true,
          yardim: 'Doçentlik unvanının alındığı tarih',
          deger: aday.docentlikTarihi,
          onDegis: (docentlikTarihi) => adayDegis({ docentlikTarihi }),
        }),
      );
    }
    if (aday.kadro === 'DR_OGR_YENIDEN') {
      tarihler.push(
        tarihAlani({
          etiketMetni: 'Son atama tarihi',
          zorunlu: true,
          yardim: 'Yalnızca bu tarihten sonraki faaliyetler değerlendirmeye alınır',
          deger: aday.sonAtamaTarihi,
          onDegis: (sonAtamaTarihi) => adayDegis({ sonAtamaTarihi }),
        }),
      );
    }
    const alanlar = beyanAlanlari(veri, aday.kadro, aday.temelAlan);
    yerlestir(
      kok,
      el(
        'section',
        { 'aria-labelledby': 'tarihler-baslik', sinif: 'yigin' },
        el('h2', { id: 'tarihler-baslik', sinif: 'baslik-4', metin: 'Tarihler' }),
        el('div', { sinif: 'izgara izgara--2-md' }, tarihler),
      ),
      alanlar.length > 0 &&
        el(
          'section',
          { 'aria-labelledby': 'beyanlar-baslik', sinif: 'yigin' },
          el(
            'div',
            null,
            el('h2', { id: 'beyanlar-baslik', sinif: 'baslik-4', metin: 'Beyanlar' }),
            el('p', { sinif: 'kucuk soluk', metin: 'Faaliyet olarak girilemeyen koşullar için beyan bilgilerinizi giriniz. Ayrıntılar için "i" simgesine tıklayın.' }),
          ),
          el(
            'div',
            { sinif: 'izgara izgara--2-md' },
            alanlar.map((alan) => beyanAlani(alan, aday.beyanlar[alan.kod], (kod, deger) => gonder({ tur: 'BEYAN_GUNCELLE', anahtar: kod, deger }))),
          ),
        ),
    );
  }

  /** @param {{ durum: any, veri: any, gonder: (eylem: any) => void }} b */
  function guncelle(b) {
    const yeni = `${b.durum.aday.kadro}|${b.durum.aday.temelAlan}|${b.veri?.guncellenmeTarihi}`;
    if (yeni === anahtar) return;
    anahtar = yeni;
    kur(b);
  }
  guncelle(baglam);
  return { kok, guncelle };
}
