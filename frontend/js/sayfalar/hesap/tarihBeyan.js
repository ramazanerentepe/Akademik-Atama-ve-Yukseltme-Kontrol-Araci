// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { ipucuDugmesi } from '../../bilesenler/ipucu.js';
import { tarihAlani, tarihSinirlariniYenile } from '../../bilesenler/tarihAlani.js';
import { beyanAlanlari, seciliBeyan } from '../../hesap/beyanAlanlari.js';
import { adayTarihSiniri } from '../../hesap/tarihSinirlari.js';
import { el, kimlikUret, sayiMetni, yerlestir } from '../../yardimcilar.js';
import { beyanAciklamasi, beyanDetayAlanlari } from './beyanDetay.js';
import { dilSinaviAlani } from './dilSinavi.js';

/**
 * @param {{ kod: string, etiket: string, aciklama: string, tip: 'sayi'|'onay'|'dilSinavi', birim?: string, yardim?: string }} alan
 * @param {any} deger
 * @param {(kod: string, deger: any) => void} onDegis
 * @param {Node|null} [aciklama] beyan yapılınca (işaretlenince ya da süre girilince) açılan ayrıntı alanları
 */
function beyanAlani(alan, deger, onDegis, aciklama = null) {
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
        onChange: () => {
          onDegis(alan.kod, girdi.checked);
          aciklamaKabi.hidden = !girdi.checked;
        },
      })
    );
    const aciklamaKabi = el('div', { sinif: 'beyan-onay__aciklama', hidden: deger !== true }, aciklama);
    return el(
      'div',
      { role: 'group', 'aria-label': alan.etiket, sinif: 'beyan-onay', veri: { hedef: `beyan-${alan.kod}` } },
      el(
        'div',
        { sinif: 'beyan-onay__satir' },
        el('label', { sinif: 'onay beyan-onay__etiket', for: kimlik }, girdi, el('span', { metin: alan.etiket })),
        ipucuDugmesi(alan.etiket, alan.aciklama),
      ),
      alan.yardim && el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: alan.yardim }),
      aciklama && aciklamaKabi,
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
  const aciklamaKabi = el('div', { sinif: 'beyan-onay__aciklama', hidden: typeof deger !== 'number' }, aciklama);
  girdi.addEventListener('input', () => {
    onDegis(alan.kod, girdi.value === '' ? undefined : Number(girdi.value));
    aciklamaKabi.hidden = girdi.value === '';
  });
  return el(
    'div',
    { sinif: 'alan', veri: { hedef: `beyan-${alan.kod}` } },
    el('label', { sinif: 'alan__etiket', for: kimlik, metin: alan.etiket }),
    el('div', { sinif: 'alan__kutu' }, girdi, alan.birim && el('span', { sinif: 'alan__ek', metin: alan.birim }), ipucuDugmesi(alan.etiket, alan.aciklama)),
    alan.yardim && el('p', { sinif: 'alan__yardim', id: yardimKimligi, metin: alan.yardim }),
    aciklama && aciklamaKabi,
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
    { sinif: 'beyan-grubu', veri: { hedef: `kosul-${maddeNo}` } },
    el('legend', { sinif: 'beyan-grubu__baslik', metin: baslik }),
    el('p', { sinif: 'kucuk soluk beyan-grubu__aciklama' }, 'Seçeneklerden birinin sağlanması yeterlidir.', ipucuDugmesi(baslik, aciklama)),
    alanlar.map((a) => {
      const oge = secenek(a.kod, a.secenek ?? a.etiket, a.yardim, ipucuDugmesi(a.secenek ?? a.etiket, a.aciklama));
      const kap = el('div', { sinif: 'beyan-grubu__deger yigin yigin--dar', hidden: secili?.kod !== a.kod });
      if (a.tip === 'sayi') {
        const { yardim, ...sayiAlani } = a;
        const enAz = `En az ${a.enAz} ${a.birim ?? ''}`.trim();
        const hata = el('p', { sinif: 'alan__hata', role: 'status' });
        const hatayiYaz = (/** @type {any} */ deger) => {
          const az = typeof deger === 'number' && deger < (a.enAz ?? 0);
          hata.textContent = az ? `${enAz} olmalıdır; ${sayiMetni(deger)} ${a.birim ?? ''} yeterli değil` : '';
          hata.hidden = !az;
        };
        hatayiYaz(sayilar.get(a.kod));
        kap.append(
          beyanAlani({ ...sayiAlani, yardim: enAz }, sayilar.get(a.kod), (kod, deger) => {
            sayilar.set(kod, deger ?? null);
            onDegis(kod, deger ?? null);
            hatayiYaz(deger);
          }),
          hata,
        );
      }
      kap.append(a.detaylar ? beyanDetayAlanlari(a.detaylar, beyanlar, onDegis) : beyanAciklamasi(a.kod, beyanlar, onDegis));
      acilanlar.push({ kod: a.kod, kap });
      oge.append(kap);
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
    // Bir tarih diğerinin sınırıdır (doçentlik ve son atama doktoradan önce olamaz); güncel değerler burada izlenir.
    const guncelTarihler = { doktoraTarihi: aday.doktoraTarihi, docentlikTarihi: aday.docentlikTarihi, sonAtamaTarihi: aday.sonAtamaTarihi };
    const adayDegis = (/** @type {Object<string, any>} */ alanlar) => {
      Object.assign(guncelTarihler, alanlar);
      gonder({ tur: 'ADAY_GUNCELLE', alanlar });
      tarihSinirlariniYenile(kok);
    };
    const tarihler = [
      tarihAlani({
        etiketMetni: 'Doktora tarihi',
        zorunlu: true,
        yardim: 'Diplomadaki ya da mezuniyet belgesindeki tarih',
        deger: aday.doktoraTarihi,
        sinir: () => adayTarihSiniri('doktoraTarihi', guncelTarihler), hedef: 'doktoraTarihi',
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
          sinir: () => adayTarihSiniri('docentlikTarihi', guncelTarihler), hedef: 'docentlikTarihi',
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
          sinir: () => adayTarihSiniri('sonAtamaTarihi', guncelTarihler), hedef: 'sonAtamaTarihi',
          onDegis: (sonAtamaTarihi) => adayDegis({ sonAtamaTarihi }),
        }),
      );
    }
    const alanlar = beyanAlanlari(veri, aday.kadro, aday.temelAlan);
    const beyanDegis = (/** @type {string} */ kod, /** @type {any} */ deger) => gonder({ tur: 'BEYAN_GUNCELLE', anahtar: kod, deger });
    const gruplar = [...new Set(alanlar.flatMap((a) => (a.grup ? [a.grup.id] : [])))].map((id) => alanlar.filter((a) => a.grup?.id === id));
    const dilSinavi = alanlar.find((a) => a.tip === 'dilSinavi');
    const tekler = alanlar.filter((a) => !a.grup && a !== dilSinavi);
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
          dilSinavi && dilSinaviAlani(dilSinavi, veri.dilSinavlari ?? [], aday.beyanlar, beyanDegis),
          tekler.length > 0 &&
            el(
              'div',
              { sinif: 'izgara izgara--2-md' },
              tekler.map((alan) =>
                beyanAlani(
                  alan,
                  aday.beyanlar[alan.kod],
                  beyanDegis,
                  alan.detaylar
                    ? beyanDetayAlanlari(alan.detaylar, aday.beyanlar, beyanDegis)
                    : alan.tip === 'onay' ? beyanAciklamasi(alan.kod, aday.beyanlar, beyanDegis) : null,
                ),
              ),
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
