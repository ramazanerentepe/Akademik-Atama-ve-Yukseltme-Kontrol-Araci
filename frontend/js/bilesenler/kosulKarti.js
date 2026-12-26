// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { eksikTarihIpucu } from '../hesap/tarihIpuclari.js';
import { el, ikon, kimlikUret, sayiMetni } from '../yardimcilar.js';
import { kosulBasligi, kosulDurumu } from './kosulIlerleme.js';

/**
 * Koşulun ek bilgilerini (ikame, başlıca eser ret nedenleri, atama yılı eksikliği …) metin satırlarına çevirir.
 * @param {any} sonuc
 * @param {(id: string) => string} ad
 * @returns {string[]}
 */
function ekSatirlar(sonuc, ad) {
  const detay = sonuc.detay ?? {};
  const satirlar = [];
  if (detay.esikCarpaniEksik) satirlar.push('Son atama yılı beyanı girilmemiş');
  if ('ana' in detay && 'ikame' in detay) {
    let satir = `Ana + ikame: ${sayiMetni(detay.ana)} + ${sayiMetni(detay.ikame)}`;
    if (detay.altEsikMevcut != null) satir += ` (alt eşikte sayılan: ${sayiMetni(detay.altEsikMevcut)})`;
    satirlar.push(satir);
  }
  if (detay.ikameEngeli) {
    const { mevcut, gerekli } = detay.ikameEngeli;
    satirlar.push(`Sınır tarihinden sonraki puan ${sayiMetni(mevcut)} / ${sayiMetni(gerekli)}: bu sınır sağlanmadan A kategorisinden ekleme yapılmaz`);
  }
  if ('altSartGerekli' in detay) {
    satirlar.push(`Alt şart: ${sayiMetni(detay.altSartMevcut)} / ${sayiMetni(detay.altSartGerekli)}`);
  }
  if (detay.saglayan) satirlar.push(`Sağlayan: Madde ${detay.saglayan}`);
  if (detay.enAzBiriSonraSaglandi === false) {
    satirlar.push('Sayılan eserlerden en az biri gerekli sınır tarihinden sonra olmalı');
  }
  for (const u of detay.uymayanlar ?? []) satirlar.push(`${ad(u.id)}: ${u.nedenler.join(', ')}`);
  return satirlar;
}

/**
 * Tek koşulun sonucu: solda durum rengi, başlıkta madde no ve kısa açıklama, altında ilerleme çubuğu.
 * Sağlanmayan koşulda uyarı kutusu (mesaj, eksik, tarih ipucu) görünür; alt koşullar, ikame, uymayan eserler
 * ve sayılan faaliyetler açılır "Ayrıntılar" bölümündedir (yazdırırken hep açık).
 * @param {{
 *   sonuc: any,
 *   faaliyetler: { id: string, kod: string, baslik?: string, puan?: number|null }[],
 *   ic?: boolean, kuralSetiVeri?: any, aday?: any,
 * }} props
 * @returns {HTMLElement}
 */
export function kosulKarti({ sonuc, faaliyetler, ic = false, kuralSetiVeri, aday }) {
  const bul = new Map(faaliyetler.map((f) => [f.id, f]));
  const ad = (/** @type {string} */ id) => {
    const f = bul.get(id);
    return f ? `${f.baslik || f.kod} (${f.kod})` : id;
  };
  const ek = ekSatirlar(sonuc, ad);
  const tarihIpucu = eksikTarihIpucu(sonuc, kuralSetiVeri, aday);
  const altSonuclar = sonuc.altSonuclar ?? [];
  const kullanilanlar = sonuc.kullanilanlar ?? [];
  const detayVar = ek.length > 0 || altSonuclar.length > 0 || kullanilanlar.length > 0;

  const kart = el('article', {
    sinif: `kosul-karti kosul-karti--${sonuc.saglandi ? 'basari' : 'uyari'}${ic ? ' kosul-karti--ic' : ''}`,
    veri: { durum: sonuc.saglandi ? 'saglandi' : 'eksik' },
  });
  kart.append(kosulBasligi(sonuc), kosulDurumu(sonuc));

  if (!sonuc.saglandi) {
    kart.append(
      el(
        'div',
        { sinif: 'uyari-kutusu uyari-kutusu--uyari uyari-kutusu--sikisik kosul-eksik' },
        el(
          'div',
          { sinif: 'uyari-kutusu__metin' },
          el('p', { metin: sonuc.mesaj }),
          el('p', { sinif: 'kalin', metin: `Eksik: ${sayiMetni(sonuc.eksik)}` }),
          tarihIpucu && el('p', { metin: tarihIpucu }),
        ),
      ),
    );
  }

  if (detayVar) {
    const detayKimligi = kimlikUret('kosul-detay');
    const metin = el('span', { metin: 'Ayrıntıları göster' });
    const detay = el('div', { id: detayKimligi, sinif: 'kosul-detay yigin yigin--dar', hidden: true });
    const dugme = el(
      'button',
      {
        type: 'button',
        sinif: 'dugme dugme--kucuk kosul-detay__dugme yazdirma-gizle',
        'aria-expanded': 'false',
        'aria-controls': detayKimligi,
        onClick: () => {
          const acik = detay.hidden;
          detay.hidden = !acik;
          dugme.setAttribute('aria-expanded', String(acik));
          metin.textContent = acik ? 'Ayrıntıları gizle' : 'Ayrıntıları göster';
        },
      },
      metin,
      ikon('asagi', 'ikon--kucuk kosul-detay__ok'),
    );

    for (const satir of ek) detay.append(el('p', { sinif: 'kucuk soluk', metin: satir }));
    if (altSonuclar.length > 0) {
      detay.append(
        el(
          'div',
          { sinif: 'kosul-alt yigin yigin--dar' },
          altSonuclar.map((/** @type {any} */ alt) => kosulKarti({ sonuc: alt, faaliyetler, ic: true, kuralSetiVeri, aday })),
        ),
      );
    }
    if (kullanilanlar.length > 0) {
      detay.append(
        el(
          'div',
          null,
          el('p', { sinif: 'kucuk kalin', metin: `Sayılan faaliyetler (${kullanilanlar.length})` }),
          el(
            'ul',
            { sinif: 'sayilan-liste kucuk' },
            kullanilanlar.map((/** @type {string} */ id) => {
              const f = bul.get(id);
              return el('li', { metin: `${ad(id)}${f?.puan != null ? ` — ${sayiMetni(f.puan)} puan` : ''}` });
            }),
          ),
        ),
      );
    }
    kart.append(el('div', { sinif: 'kosul-detay-kap' }, dugme, detay));
  }
  return kart;
}
