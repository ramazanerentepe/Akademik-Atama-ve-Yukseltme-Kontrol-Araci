// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { faaliyetTarihSiniri } from '../hesap/formAlanlari.js';
import { tarihHatasi } from '../hesap/tarihSinirlari.js';
import { el, ikon, sayiMetni, tarihYaz } from '../yardimcilar.js';

export const TUR_YOK_MESAJI = 'Bu tür artık kural setinde yok; silebilirsiniz';
export const TARIHSIZ_UYARI = 'Tarih girilmedi — tarih sınırlı koşullarda sayılmaz';
/** Kural setinde bulunmayan faaliyet türlerinin toplandığı kategori. */
export const DIGER = { kod: '?', ad: 'Kural setinde olmayan türler' };

/**
 * Tavan notundaki son `a → b` kısmından kısa çip metni; bulunamazsa "Tavan uygulandı".
 * @param {string[]} notlar
 */
export function kisaTavanMetni(notlar) {
  const son = notlar
    .map((n) => /(\S+) → (\S+)\s*$/.exec(n))
    .filter(Boolean)
    .pop();
  return son ? `Tavan: ${son[1]} → ${son[2]}` : 'Tavan uygulandı';
}

/**
 * Mükerrer olduğu için puanlanmayan faaliyetlerin kimlikleri (motor uyarılarında `tur` MUKERRER_ESER /
 * MUKERRER_ATIF). Bunlar 0 puanla ve işaretli satır olarak gösterilir.
 * @param {any|null} rapor
 * @returns {Set<string>}
 */
export function mukerrerKimlikleri(rapor) {
  return new Set(
    (rapor?.uyarilar ?? [])
      .filter((/** @type {any} */ u) => typeof u.tur === 'string' && u.tur.startsWith('MUKERRER_'))
      .map((/** @type {any} */ u) => u.faaliyetId),
  );
}

/**
 * Faaliyetleri kural setindeki kategorilerine göre gruplar; kural setinde olmayan türler "?" altında toplanır.
 * @param {any[]} faaliyetler
 * @param {{ kod: string, ad: string }[]} kategoriler
 * @param {{ kod: string, kategori: string }[]} turler
 */
export function kategoriyeGoreGrupla(faaliyetler, kategoriler, turler) {
  const kategoriKodu = new Map(turler.map((t) => [t.kod, t.kategori]));
  /** @type {Map<string, any[]>} */
  const harita = new Map();
  for (const f of faaliyetler) {
    const kod = kategoriKodu.get(f.kod) ?? DIGER.kod;
    if (!harita.has(kod)) harita.set(kod, []);
    harita.get(kod)?.push(f);
  }
  return [...kategoriler, DIGER]
    .filter((k) => harita.has(k.kod))
    .map((k) => ({ kategori: k, satirlar: /** @type {any[]} */ (harita.get(k.kod)) }));
}

/**
 * Satırın çipleri: başlıca eser, kısa tavan notu (tam metin odakta ve ekran okuyucuda), puan uyarısı.
 * @param {any} f
 * @param {any} satir rapordaki puanlı satır
 * @param {string|undefined} uyari
 */
function satirCipleri(f, satir, uyari) {
  const cipler = [];
  if (f.baslicaEser) cipler.push(el('span', { sinif: 'cip cip--cerceveli', metin: 'Başlıca eser ★' }));
  if (satir && satir.notlar.length > 0) {
    const tamNot = satir.notlar.join(' ');
    cipler.push(
      el('span', {
        sinif: 'cip cip--cerceveli tavan-notu',
        tabindex: 0,
        role: 'note',
        title: tamNot,
        'aria-label': tamNot,
        metin: `ⓘ ${kisaTavanMetni(satir.notlar)}`,
      }),
    );
  }
  if (uyari) cipler.push(el('span', { sinif: 'cip cip--cerceveli cip--uyari', metin: uyari }));
  return cipler.length > 0 ? el('div', { sinif: 'cipler' }, cipler) : null;
}

/**
 * Düzenle ve Sil ikon düğmeleri; bilinmeyen türde Düzenle pasif ve gerekçesi açıklamadadır.
 * @param {any} f
 * @param {boolean} turYok
 * @param {(f: any) => void} onDuzenle
 * @param {(f: any) => void} onSil
 */
function islemler(f, turYok, onDuzenle, onSil) {
  const duzenle = turYok
    ? el(
        'span',
        { sinif: 'ipucu', title: TUR_YOK_MESAJI },
        el(
          'button',
          { type: 'button', sinif: 'dugme dugme--ikon', disabled: true, 'aria-label': `Düzenle: ${f.baslik}`, 'aria-describedby': `tur-yok-${f.id}` },
          ikon('duzenle', 'ikon--kucuk'),
        ),
        el('span', { id: `tur-yok-${f.id}`, sinif: 'gorunmez', metin: TUR_YOK_MESAJI }),
      )
    : el(
        'button',
        { type: 'button', sinif: 'dugme dugme--ikon', 'aria-label': `Düzenle: ${f.baslik}`, title: 'Düzenle', onClick: () => onDuzenle(f) },
        ikon('duzenle', 'ikon--kucuk'),
      );
  const sil = el(
    'button',
    { type: 'button', sinif: 'dugme dugme--ikon dugme--tehlike-metin', 'aria-label': `Sil: ${f.baslik}`, title: 'Sil', onClick: () => onSil(f) },
    ikon('sil', 'ikon--kucuk'),
  );
  return [duzenle, sil];
}

/**
 * Eklenen faaliyetler kategoriye göre gruplanır; grup başlığında kategori toplamı yazar. Satırda tarihsiz
 * uyarısı, mükerrer eser / atıf notu ve tavan notu çip olarak, düzenle ve sil ikon düğmesi olarak görünür.
 * Mükerrer olduğu için puanlanmayan satır işaretlenir ve 0 puan gösterir. Liste boşsa boş durum gösterilir.
 * Dar ekranda tablo CSS ile yığılmış listeye dönüşür (`.tablo--yigin`); roller açıkça verildiği için
 * görünüm değişse de tablo anlamı korunur.
 * @param {{
 *   faaliyetler: any[], rapor: any|null,
 *   kategoriler?: { kod: string, ad: string }[], turler?: { kod: string, kategori: string }[],
 *   bilinenKodlar?: Set<string>, aday?: any,
 *   onDuzenle: (f: any) => void, onSil: (f: any) => void,
 * }} props
 * @returns {HTMLElement}
 */
export function faaliyetTablosu({ faaliyetler, rapor, kategoriler = [], turler = [], bilinenKodlar, aday, onDuzenle, onSil }) {
  if (faaliyetler.length === 0) {
    return el(
      'div',
      { sinif: 'bos-durum' },
      ikon('not-ekle', 'ikon--dev'),
      el('p', { metin: 'Henüz faaliyet eklemediniz' }),
      el('p', { sinif: 'kucuk', metin: 'Yukarıdan bir faaliyet türü seçerek başlayın.' }),
    );
  }
  const puanlar = new Map((rapor?.faaliyetler ?? []).map((/** @type {any} */ s) => [s.id, s]));
  const uyarilar = new Map((rapor?.uyarilar ?? []).map((/** @type {any} */ u) => [u.faaliyetId, u.mesaj]));
  const mukerrerler = mukerrerKimlikleri(rapor);
  const turHaritasi = new Map(turler.map((t) => [t.kod, t]));

  const tablo = el(
    'table',
    { sinif: 'tablo tablo--yigin faaliyet-tablosu', role: 'table', 'aria-label': 'Eklenen faaliyetler' },
    el(
      'thead',
      { role: 'rowgroup' },
      el(
        'tr',
        { role: 'row' },
        el('th', { scope: 'col', role: 'columnheader', metin: 'Kod' }),
        el('th', { scope: 'col', role: 'columnheader', metin: 'Başlık' }),
        el('th', { scope: 'col', role: 'columnheader', metin: 'Tarih' }),
        el('th', { scope: 'col', role: 'columnheader', sinif: 'sag', metin: 'Puan' }),
        el('th', { scope: 'col', role: 'columnheader', sinif: 'sag', metin: 'İşlemler' }),
      ),
    ),
  );

  for (const { kategori, satirlar } of kategoriyeGoreGrupla(faaliyetler, kategoriler, turler)) {
    const toplam = satirlar.reduce((t, f) => t + (puanlar.get(f.id)?.puan ?? 0), 0);
    const govde = el(
      'tbody',
      { role: 'rowgroup' },
      el(
        'tr',
        { sinif: 'tablo__grup', role: 'row' },
        el(
          'th',
          { colspan: 5, scope: 'colgroup', role: 'cell' },
          `${kategori.kod} — ${kategori.ad}`,
          el('span', { sinif: 'kucuk soluk grup-toplami', metin: `Kategori toplamı: ${sayiMetni(toplam)}` }),
        ),
      ),
    );
    for (const f of satirlar) {
      const satir = puanlar.get(f.id);
      const gecersizTarih = tarihHatasi(f.tarih, faaliyetTarihSiniri(turHaritasi.get(f.kod), aday));
      const mukerrer = mukerrerler.has(f.id);
      const turYok = Boolean(bilinenKodlar && !bilinenKodlar.has(f.kod));
      govde.append(
        el(
          'tr',
          { role: 'row', veri: { id: f.id, hedef: `faaliyet-${f.id}` }, sinif: mukerrer ? 'faaliyet-tablosu__satir--mukerrer' : undefined },
          el('td', { role: 'cell', sinif: 'faaliyet-tablosu__kod', metin: f.kod }),
          el(
            'td',
            { role: 'cell', sinif: 'faaliyet-tablosu__baslik' },
            el('span', { metin: f.baslik }),
            (!f.tarih || gecersizTarih || mukerrer) && el(
              'div',
              { sinif: 'cipler' },
              mukerrer && el('span', { sinif: 'cip cip--cerceveli cip--uyari mukerrer-notu', role: 'note', metin: uyarilar.get(f.id) }),
              !f.tarih && el('span', { sinif: 'cip cip--cerceveli cip--uyari tarihsiz', metin: TARIHSIZ_UYARI }),
              gecersizTarih && el('span', { sinif: 'cip cip--cerceveli cip--uyari', metin: `Tarihi düzeltin: ${gecersizTarih}` }),
            ),
          ),
          el('td', { role: 'cell', 'data-etiket': 'Tarih', metin: tarihYaz(f.tarih) || '—' }),
          el(
            'td',
            { role: 'cell', sinif: 'sag', 'data-etiket': 'Puan' },
            el('span', { sinif: 'kalin sayi faaliyet-puani', metin: satir ? sayiMetni(satir.puan) : mukerrer ? '0' : '—' }),
            satirCipleri(f, satir, mukerrer ? undefined : uyarilar.get(f.id)),
          ),
          el('td', { role: 'cell', sinif: 'tablo__islemler' }, islemler(f, turYok, onDuzenle, onSil)),
        ),
      );
    }
    tablo.append(govde);
  }
  return el('div', { sinif: 'tablo-kap' }, tablo);
}
