// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { alanOku, alanYaz, faaliyetDogrula, formAlanlari } from '../hesap/formAlanlari.js';
import { el, kimlikUret } from '../yardimcilar.js';
import { pencereAc, pencereKapat } from './pencere.js';
import { puanOnizleme } from './puanOnizleme.js';

/**
 * Yeni faaliyet taslağı; sayı alanları boş başlar, gizli alanlar motorun varsayılanını kullanır.
 * @param {any} tur
 * @param {import('../hesap/formAlanlari.js').Alan[]} alanlar
 */
export function bosTaslak(tur, alanlar) {
  const miktarAlani = alanlar.some((a) => a.ad === 'miktar' && !a.kosul);
  return {
    kod: tur.kod,
    baslik: '',
    secenek: (tur.secenekler ?? []).length === 1 ? tur.secenekler[0].secenekKodu : null,
    tarih: '',
    yazarSayisi: 1,
    yazarSirasi: 1,
    miktar: miktarAlani ? undefined : 1,
    baslicaEser: false,
    ozellikler: {},
  };
}

/**
 * Faaliyet türünün alanlarını `formAlanlari` ile kuran form; modal pencerede açılır (dar ekranda tam ekran).
 * `baslangic` verilirse düzenleme kipidir. Hatalar ilk "Kaydet" denemesinden sonra alanların altında görünür;
 * form geçerliyken puan önizlemesi formun altında sabit kutuda durur. Koşullu alanlar (ör. bursiyer süresi)
 * taslağa göre gösterilir/gizlenir.
 * @param {{
 *   tur: any, kuralSetiVeri: any, kuralSeti: any, aday: any, baslangic?: any,
 *   onKaydet: (faaliyet: any) => void, onKapandi?: () => void,
 * }} props
 * @returns {HTMLDialogElement}
 */
export function faaliyetFormunuAc({ tur, kuralSetiVeri, kuralSeti, aday, baslangic, onKaydet, onKapandi }) {
  const yayinKategorisiMi = ['A', 'B', 'C', 'D', 'E', 'F', 'K'].includes((tur.kod ?? '').charAt(0).toUpperCase());

  const alanlar = formAlanlari(tur, kuralSetiVeri, aday.kadro, aday.temelAlan)
    .filter((alan) => {
      if (!yayinKategorisiMi && alan.etiket && alan.etiket.toLowerCase().includes('lisansüstü tezimden')) {
        return false;
      }
      return true;
    })
    .map((alan) => {
      if (alan.tip === 'tarih' || alan.ad === 'tarih') {
        return {
          ...alan,
          zorunlu: true,
          yardim: 'Makalenin yayımlandığı (diğer çalışmalarda tescil, sunum veya tamamlanma) tarihi girin; başvuru tarihinden sonra olamaz. Son atama ya da doktora mezuniyetinizden sonraki çalışmalar ilgili şartlarda sayılır.',
        };
      }
      return alan;
    });

  let taslak = baslangic ? { ...baslangic } : bosTaslak(tur, alanlar);
  let denendi = false;

  const baslikKimligi = kimlikUret('faaliyet-formu-baslik');
  /** @type {{ alan: any, kok: HTMLElement, girdi: HTMLInputElement|HTMLSelectElement, yardim: HTMLElement|null }[]} */
  const ogeler = [];

  const duzeltilmisAltBaslik = (tur.ad ?? '').replace(/\s*\/\s*/g, ' / ');

  const form = /** @type {HTMLFormElement} */ (el('form', { sinif: 'pencere__govde pencere__govde--ayrik yigin', novalidate: true }));
  for (const alan of alanlar) {
    const ogeler2 = alanOlustur(alan, alanOku(taslak, alan.ad), (ham) => {
      taslak = alanYaz(taslak, alan, ham);
      yenile();
    });
    ogeler.push({ alan, ...ogeler2 });
    form.append(ogeler2.kok);
  }

  /** @type {string|null} */
  let sonOnizlemeMetni = null;
  const onizlemeKabi = el('div', { sinif: 'pencere__ek', 'aria-live': 'polite' });
  const kaydetDugmesi = el('button', { type: 'submit', sinif: 'dugme dugme--ana', metin: 'Kaydet' });
  const pencere = /** @type {HTMLDialogElement} */ (
    el(
      'dialog',
      { sinif: 'pencere pencere--genis pencere--tam faaliyet-formu', 'aria-labelledby': baslikKimligi },
      el(
        'h2',
        { sinif: 'pencere__baslik', id: baslikKimligi },
        `${baslangic ? 'Faaliyeti düzenle' : 'Faaliyet ekle'}: ${tur.kod}`,
        el('span', { sinif: 'pencere__alt-baslik', metin: duzeltilmisAltBaslik }),
      ),
      form,
      onizlemeKabi,
      el(
        'div',
        { sinif: 'pencere__eylemler' },
        el('button', { type: 'button', sinif: 'dugme', metin: 'Vazgeç', onClick: () => pencereKapat(pencere) }),
        kaydetDugmesi,
      ),
    )
  );
  // Kaydet düğmesi formun dışında durur (önizleme arada); form özniteliğiyle bağlanır.
  const formKimligi = kimlikUret('faaliyet-formu');
  form.id = formKimligi;
  kaydetDugmesi.setAttribute('form', formKimligi);

  form.addEventListener('submit', (olay) => {
    olay.preventDefault();
    denendi = true;
    const gecerli = yenile();
    if (gecerli) {
      const sonuc = taslak;
      pencereKapat(pencere);
      onKaydet(sonuc);
    } else {
      const ilkHatali = ogeler.find((o) => !o.kok.hidden && o.kok.classList.contains('alan--hata'));
      ilkHatali?.girdi.focus();
    }
  });

  /** Görünürlük, hatalar ve önizlemeyi taslağa göre günceller; geçerliyse true döner. */
  function yenile() {
    const hatalar = { ...faaliyetDogrula(taslak, alanlar) };
    if (!taslak.tarih) {
      hatalar.tarih = 'Lütfen faaliyet tarihini seçiniz.';
    }
    const gecerli = Object.keys(hatalar).length === 0;
    for (const { alan, kok, girdi, yardim } of ogeler) {
      kok.hidden = Boolean(alan.kosul && !alan.kosul(taslak));
      if (!yardim) continue;
      const hata = denendi ? hatalar[alan.ad] : undefined;
      kok.classList.toggle('alan--hata', Boolean(hata));
      yardim.textContent = hata ?? alan.yardim ?? '';
      yardim.hidden = !yardim.textContent;
      if (hata) girdi.setAttribute('aria-invalid', 'true');
      else girdi.removeAttribute('aria-invalid');
    }
    onizlemeKabi.hidden = !gecerli;
    // Canlı bölge her tuşta yeniden yazılırsa ekran okuyucu tekrar tekrar okur; metin aynıysa dokunulmaz.
    if (!gecerli) {
      if (onizlemeKabi.firstChild) onizlemeKabi.replaceChildren();
      sonOnizlemeMetni = null;
    } else {
      const onizleme = puanOnizleme(taslak, kuralSeti);
      if (sonOnizlemeMetni !== onizleme.textContent || !onizlemeKabi.firstChild) {
        sonOnizlemeMetni = onizleme.textContent;
        onizlemeKabi.replaceChildren(onizleme);
      }
    }
    return gecerli;
  }

  document.body.append(pencere);
  yenile();
  pencereAc(pencere, {
    odakGeri: false,
    onKapat: () => {
      pencere.remove();
      onKapandi?.();
    },
  });
  return pencere;
}

/**
 * Tek form alanı (metin, sayı, tarih, seçim ya da onay kutusu).
 * @param {import('../hesap/formAlanlari.js').Alan} alan
 * @param {any} deger
 * @param {(ham: any) => void} degisti
 */
function alanOlustur(alan, deger, degisti) {
  const kimlik = kimlikUret('ff');
  if (alan.tip === 'onay') {
    const girdi = /** @type {HTMLInputElement} */ (
      el('input', { type: 'checkbox', id: kimlik, checked: deger === true, onChange: () => degisti(girdi.checked) })
    );
    const etiket = el('label', { sinif: 'onay', for: kimlik }, girdi, el('span', { metin: alan.etiket }));
    if (!alan.yardim) return { kok: etiket, girdi, yardim: null };
    // Yardım metni etiketin dışında durur (erişilebilir ada karışmaz), aria-describedby ile bağlanır.
    const yardimKimligi = `${kimlik}-yardim`;
    girdi.setAttribute('aria-describedby', yardimKimligi);
    const kok = el('div', { sinif: 'onay-alani' }, etiket, el('p', { id: yardimKimligi, sinif: 'alan__yardim', metin: alan.yardim }));
    return { kok, girdi, yardim: null };
  }

  const yardimKimligi = `${kimlik}-yardim`;
  const ortak = {
    id: kimlik,
    sinif: 'alan__girdi',
    required: alan.zorunlu,
    'aria-describedby': yardimKimligi,
  };
  /** @type {HTMLInputElement|HTMLSelectElement} */
  let girdi;
  if (alan.tip === 'secim') {
    girdi = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        ortak,
        el('option', { value: '' }),
        (alan.secenekler ?? []).map((s) => el('option', { value: s.deger, metin: s.etiket })),
      )
    );
    girdi.value = deger ?? '';
    girdi.addEventListener('change', () => degisti(girdi.value));
  } else {
    const tip = alan.tip === 'sayi' ? 'number' : alan.tip === 'tarih' ? 'date' : 'text';
    const bugun = new Date().toISOString().split('T')[0];
    girdi = /** @type {HTMLInputElement} */ (
      el('input', {
        ...ortak,
        type: tip,
        min: alan.tip === 'sayi' ? alan.min : undefined,
        max: tip === 'date' ? bugun : undefined,
        step: alan.tip === 'sayi' ? 'any' : undefined,
        inputmode: alan.tip === 'sayi' ? 'decimal' : undefined,
        value: deger ?? '',
      })
    );
    girdi.addEventListener('input', () => {
      if (tip === 'date' && girdi.value && girdi.value > bugun) {
        girdi.value = bugun;
      }
      degisti(girdi.value);
    });
  }
  const yardim = el('p', { id: yardimKimligi, sinif: 'alan__yardim' });
  const kok = el(
    'div',
    { sinif: 'alan' },
    el('label', { sinif: 'alan__etiket', for: kimlik }, alan.etiket, alan.zorunlu && el('span', { sinif: 'alan__zorunlu', 'aria-hidden': 'true', metin: ' *' })),
    el('div', { sinif: 'alan__kutu' }, girdi),
    yardim,
  );
  return { kok, girdi, yardim };
}
