// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { ipucuDugmesi } from '../../bilesenler/ipucu.js';
import { beyanAlanlari, seciliBeyan } from '../../hesap/beyanAlanlari.js';
import { el, kimlikUret, yerlestir } from '../../yardimcilar.js';

/**
 * @param {{ etiketMetni: string, deger: string, zorunlu?: boolean, yardim?: string, onDegis: (deger: string) => void }} p
 */
function tarihAlani({ etiketMetni, deger, zorunlu = false, yardim, onDegis }) {
  const kimlik = kimlikUret('tarih');
  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: kimlik,
      type: 'date',
      sinif: 'alan__girdi',
      required: zorunlu,
      'aria-describedby': yardim ? `${kimlik}-yardim` : undefined,
      value: deger ?? '',
    })
  );
  girdi.addEventListener('input', () => onDegis(girdi.value));
  girdi.addEventListener('change', () => onDegis(girdi.value));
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
  const girdi = /** @type {HTMLInputElement} */ (
    el('input', {
      id: kimlik,
      type: 'number',
      sinif: 'alan__girdi',
      min: 0,
      step: 'any',
      inputmode: 'decimal',
      'aria-describedby': alan.yardim ? yardimKimligi : undefined,
      value: deger ?? '',
    })
  );
  girdi.addEventListener('input', () => onDegis(alan.kod, girdi.value === '' ? undefined : Number(girdi.value)));
  return el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik, metin: alan.etiket }),
    el('div', { sinif: 'alan__kutu' }, girdi, alan.birim && el('span', { sinif: 'alan__ek', metin: alan.birim }), ipucuDugmesi(alan.etiket, alan.aciklama)),
    alan.yardim && el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: alan.yardim }),
  );
}

/**
 * Biri yeterli olan beyanlar (Madde 7, 13f, 14e): tek seçim. Süre gibi değer isteyen alan yalnızca seçeneği
 * seçilince açılır. Seçim değişince diğer seçeneklerin beyanı silinir; kayıt yalnız seçileni taşır.
 * @param {import('../../hesap/beyanAlanlari.js').BeyanAlani[]} alanlar
 * @param {Object<string, any>} beyanlar
 * @param {(kod: string, deger: any) => void} onDegis
 */
function beyanGrubu(alanlar, beyanlar, onDegis) {
  const { maddeNo, aciklama } = /** @type {import('../../hesap/beyanAlanlari.js').BeyanGrubu} */ (alanlar[0].grup);
  const ad = kimlikUret('beyan-grubu');
  const baslik = `Madde ${maddeNo}: birini seçin`;
  const secili = seciliBeyan(alanlar, beyanlar);
  // Seçenekler arasında gezinirken yazılmış süre kaybolmasın.
  /** @type {Map<string, any>} */
  const sayilar = new Map(alanlar.filter((a) => a.tip === 'sayi').map((a) => [a.kod, beyanlar[a.kod] ?? null]));
  /** @type {{ kod: string, kap: HTMLElement }[]} */
  const acilanlar = [];

  /** @param {string|null} kod */
  function sec(kod) {
    for (const a of alanlar) {
      if (a.tip === 'onay') onDegis(a.kod, a.kod === kod);
      else onDegis(a.kod, a.kod === kod ? sayilar.get(a.kod) : undefined);
    }
    for (const a of acilanlar) a.kap.hidden = a.kod !== kod;
  }

  /** @param {string|null} kod @param {string} etiketMetni @param {string} [yardim] @param {Node|null} [ipucu] */
  function secenek(kod, etiketMetni, yardim, ipucu = null) {
    const kimlik = kimlikUret('beyan-secenegi');
    const girdi = el('input', {
      id: kimlik,
      type: 'radio',
      name: ad,
      checked: (secili?.kod ?? null) === kod,
      'aria-describedby': yardim ? `${kimlik}-yardim` : undefined,
      onChange: () => sec(kod),
    });
    return el(
      'div',
      { sinif: 'beyan-grubu__secenek' },
      el(
        'div',
        { sinif: 'beyan-onay__satir' },
        el('label', { sinif: 'onay beyan-onay__etiket', for: kimlik }, girdi, el('span', { metin: etiketMetni })),
        ipucu,
      ),
      yardim && el('p', { sinif: 'alan__yardim', id: `${kimlik}-yardim`, metin: yardim }),
    );
  }

  return el(
    'fieldset',
    { sinif: 'beyan-grubu' },
    el('legend', { sinif: 'beyan-grubu__baslik', metin: baslik }),
    el('p', { sinif: 'kucuk soluk beyan-grubu__aciklama' }, 'Seçeneklerden birinin sağlanması yeterlidir.', ipucuDugmesi(baslik, aciklama)),
    alanlar.map((a) => {
      const oge = secenek(a.kod, a.secenek ?? a.etiket, a.yardim, ipucuDugmesi(a.secenek ?? a.etiket, a.aciklama));
      if (a.tip === 'sayi') {
        const { yardim, ...sayiAlani } = a;
        const kap = el(
          'div',
          { sinif: 'beyan-grubu__deger', hidden: secili?.kod !== a.kod },
          beyanAlani({ ...sayiAlani, yardim: `En az ${a.enAz} ${a.birim ?? ''}`.trim() }, sayilar.get(a.kod), (kod, deger) => {
            sayilar.set(kod, deger ?? null);
            onDegis(kod, deger ?? null);
          }),
        );
        acilanlar.push({ kod: a.kod, kap });
        oge.append(kap);
      }
      return oge;
    }),
    secenek(null, 'Hiçbiri'),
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
        yardim: 'Diplomadaki ya da mezuniyet belgesindeki tarih',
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
          yardim: 'Madde 8 yalnız bu tarihten sonraki faaliyetleri sayar',
          deger: aday.sonAtamaTarihi,
          onDegis: (sonAtamaTarihi) => adayDegis({ sonAtamaTarihi }),
        }),
      );
    }
    const alanlar = beyanAlanlari(veri, aday.kadro, aday.temelAlan);
    const beyanDegis = (/** @type {string} */ kod, /** @type {any} */ deger) => gonder({ tur: 'BEYAN_GUNCELLE', anahtar: kod, deger });
    const gruplar = [...new Set(alanlar.flatMap((a) => (a.grup ? [a.grup.id] : [])))].map((id) => alanlar.filter((a) => a.grup?.id === id));
    const tekler = alanlar.filter((a) => !a.grup);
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
            el('p', { sinif: 'kucuk soluk', metin: 'Faaliyet olarak girilemeyen koşullar için beyanınız. Ayrıntı için "i" simgesine bakın.' }),
          ),
          gruplar.map((grup) => beyanGrubu(grup, aday.beyanlar, beyanDegis)),
          tekler.length > 0 &&
            el(
              'div',
              { sinif: 'izgara izgara--2-md' },
              tekler.map((alan) => beyanAlani(alan, aday.beyanlar[alan.kod], beyanDegis)),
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
