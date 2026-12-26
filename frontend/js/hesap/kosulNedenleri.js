// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { sayiMetni, tarihYaz } from '../yardimcilar.js';
import { dilSinaviMetni } from './dilSinaviMetni.js';
import { aciklamaKodu, beyanBilgisi, beyanDegerMetni } from './etiketler.js';

const SINIR_ADLARI = /** @type {Object<string, string>} */ ({ doktora: 'Doktora', docentlik: 'Doçentlik', sonAtama: 'Son atama' });

/**
 * Eksik ya da uygun olmayan beyan ayrıntısının açıklaması.
 * @param {{ kod: string, neden: string }} eksik
 */
export function detayEksigiMetni({ kod, neden }) {
  const bilgi = beyanBilgisi(kod);
  const ad = bilgi?.etiket ?? kod;
  if (neden === 'UYGUN_DEGIL') return bilgi?.uygunDegil ?? `${ad} bu koşulda sayılmıyor`;
  if (neden === 'ILERI_TARIH') return `${ad} başvuru tarihinden sonra olamaz`;
  if (neden === 'SIRA') return `${ad} başlangıçtan önce olamaz`;
  return `${ad} girilmedi`;
}

/**
 * Başlıca eserlerin unvan tarihine göre dökümü (Madde 13a, 14a): özet satırı ve eser başına bir satır.
 * @param {any} analiz
 * @param {(id: string) => string} ad
 * @returns {string[]}
 */
export function tarihAnaliziSatirlari(analiz, ad) {
  const sinir = SINIR_ADLARI[analiz.sinir] ?? analiz.sinir;
  if (analiz.sinirTarihi === null) return [`${sinir} tarihi girilmediği için eserlerin sırası belirlenemiyor`];
  const kucuk = sinir.toLocaleLowerCase('tr');
  const say = (/** @type {string} */ durum) => analiz.eserler.filter((/** @type {any} */ e) => e.durum === durum).length;
  const metinler = /** @type {Object<string, string>} */ ({
    sonra: `${kucuk} sonrası`, once: `${kucuk} öncesi`, tarihsiz: 'tarih girilmemiş, sonra sayılmaz',
  });
  return [
    `${sinir} tarihi ${tarihYaz(analiz.sinirTarihi)}: ${say('sonra')} eser sonra, ${say('once')} eser önce, ${say('tarihsiz')} eser tarihsiz`,
    ...analiz.eserler.map((/** @type {any} */ e) => `${ad(e.id)}${e.tarih ? `, ${tarihYaz(e.tarih)}` : ''}: ${metinler[e.durum]}`),
  ];
}

/**
 * Sağlanmayan koşulun, eksik puan / adet dışındaki nedenleri. Alt koşullu maddede yalnız beyan edilmiş
 * seçeneklerin nedenleri yazılır.
 * @param {any} sonuc
 * @returns {string[]}
 */
export function eksikNedenleri(sonuc) {
  if (sonuc.saglandi) return [];
  const detay = sonuc.detay ?? {};
  /** @type {string[]} */
  const satirlar = [];
  if (detay.dilSinavi) satirlar.push(dilSinaviMetni(detay.dilSinavi));
  if (detay.deger) satirlar.push(...(detay.detayEksikleri ?? []).map(detayEksigiMetni));
  if (detay.altSartTezTuru && detay.altSartMevcut < detay.altSartGerekli) satirlar.push('En az bir faaliyet doktora tezinden üretilmiş olmalı');
  if (detay.enAzBiriSonraSaglandi === false) satirlar.push('Sayılan eserlerden en az biri gerekli sınır tarihinden sonra olmalı');
  for (const alt of sonuc.altSonuclar ?? []) {
    if (alt.detay?.deger) satirlar.push(...eksikNedenleri(alt), ...(alt.eksik > 0 && alt.gerekli > 1 ? [alt.mesaj] : []));
  }
  return satirlar;
}

/**
 * Beyanın girilmiş ayrıntıları ve adayın açıklaması, "etiket: değer" satırları olarak.
 * @param {any} detay koşul sonucunun `detay` alanı
 * @param {Object<string, any>} beyanlar
 * @returns {string[]}
 */
export function beyanSatirlari(detay, beyanlar) {
  const beyanKodu = detay?.beyanKodu ?? detay?.carpanBeyani;
  if (!beyanKodu || !detay.deger) return [];
  const satirlar = [];
  for (const kod of new Set([...(detay.detayKodlari ?? []), aciklamaKodu(beyanKodu)])) {
    const metin = beyanDegerMetni(kod, beyanlar[kod]);
    if (metin) satirlar.push(`${beyanBilgisi(kod)?.etiket ?? 'Açıklama'}: ${metin}`);
  }
  return satirlar;
}

/**
 * Alt şart satırı (ör. D-1 türü ya da doktora tezinden en az bir faaliyet).
 * @param {any} detay
 */
export function altSartMetni(detay) {
  const ad = detay.altSartTezTuru ? 'Doktora tezinden üretilen' : 'Alt şart';
  return `${ad}: ${sayiMetni(detay.altSartMevcut)} / ${sayiMetni(detay.altSartGerekli)}`;
}
