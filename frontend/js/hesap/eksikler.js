// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { beyanBilgisi } from './etiketler.js';
import { faaliyetTarihSiniri } from './formAlanlari.js';
import { eksikNedenleri, tarihAnaliziSatirlari } from './kosulNedenleri.js';
import { adayTarihSiniri, tarihHatasi } from './tarihSinirlari.js';

/**
 * Bir adımda tamamlanmamış alan ya da sağlanmamış koşul. `ad` kısa addır, `nedenler` neyin eksik olduğunu
 * söyler, `hedef` ise eksiğin adımdaki yeridir (öğenin `data-hedef` değeri).
 * @typedef {{ adim: number, ad: string, aciklama?: string, nedenler: string[], hedef: string }} Eksik
 * @typedef {{ aday: any, rapor?: any|null, faaliyetler?: any[], turler?: any[] }} EksikGirdisi
 */

/**
 * Yalnız 2. adımdaki beyanlarla sağlanabilen koşul mu? (beyan koşulu, bütün seçenekleri beyan olan koşul
 * ya da atama yılı beyanı / açıklaması girilmemiş koşul)
 * @param {any} sonuc
 * @returns {boolean}
 */
function beyanKosuluMu(sonuc) {
  if (sonuc.detay?.beyanKodu || sonuc.detay?.esikCarpaniEksik || sonuc.detay?.detayEksikleri?.length > 0) return true;
  const altlar = sonuc.altSonuclar ?? [];
  return altlar.length > 0 && altlar.every(beyanKosuluMu);
}

/** @param {any} aday @returns {Eksik[]} */
function kadroEksikleri(aday) {
  /** @type {Eksik[]} */
  const eksikler = [];
  if (!aday.kadro) eksikler.push({ adim: 0, ad: 'Kadro', nedenler: ['Seçilmedi'], hedef: 'kadro' });
  if (!aday.temelAlan) eksikler.push({ adim: 0, ad: 'Temel alan', nedenler: ['Seçilmedi'], hedef: 'temelAlan' });
  return eksikler;
}

/**
 * Kadroya göre gereken tarihler. Sınır dışındaki tarih (dosyadan gelmiş ya da doktora tarihi sonradan
 * değişmiş olabilir) eksik sayılır.
 * @param {any} aday
 * @returns {Eksik[]}
 */
function tarihEksikleri(aday) {
  /** @type {['doktoraTarihi'|'docentlikTarihi'|'sonAtamaTarihi', string][]} */
  const gerekenler = [['doktoraTarihi', 'Doktora tarihi']];
  if (aday.kadro === 'PROFESOR') gerekenler.push(['docentlikTarihi', 'Doçentlik tarihi']);
  if (aday.kadro === 'DR_OGR_YENIDEN') gerekenler.push(['sonAtamaTarihi', 'Son atama tarihi']);
  return gerekenler.flatMap(([alan, ad]) => {
    const neden = aday[alan] ? tarihHatasi(aday[alan], adayTarihSiniri(alan, aday)) : 'Tarih girilmedi';
    return neden ? [{ adim: 1, ad, nedenler: [neden], hedef: alan }] : [];
  });
}

/** @param {any} k sağlanmayan beyan koşulu @returns {Eksik} */
function beyanEksigi(k) {
  const kod = k.detay?.beyanKodu ?? k.detay?.carpanBeyani ?? (k.detay?.esikCarpaniEksik ? 'ATAMA_YIL' : null);
  const etiket = kod ? beyanBilgisi(kod)?.etiket : undefined;
  const nedenler = eksikNedenleri(k);
  // Yetersiz puan ya da süre girilmişse gereken değer de yazılır.
  if (nedenler.length > 0 && k.gerekli > 1 && k.mevcut > 0 && k.eksik > 0) nedenler.unshift(k.mesaj);
  return {
    adim: 1,
    ad: etiket ? `${etiket} (Madde ${k.maddeNo})` : `Madde ${k.maddeNo}`,
    aciklama: k.aciklama,
    nedenler: nedenler.length > 0 ? nedenler : [k.detay?.esikCarpaniEksik ? 'Süre girilmedi' : k.mesaj],
    hedef: kod ? `beyan-${kod}` : `kosul-${k.maddeNo}`,
  };
}

/** @param {EksikGirdisi} g @returns {Eksik[]} */
function faaliyetEksikleri({ aday, rapor, faaliyetler = [], turler = [] }) {
  const tur = new Map(turler.map((t) => [t.kod, t]));
  const adlar = new Map(faaliyetler.map((f) => [f.id, `${f.baslik || f.kod} (${f.kod})`]));
  const ad = (/** @type {string} */ id) => adlar.get(id) ?? id;
  const tarihliler = faaliyetler.flatMap((f) => {
    const neden = tarihHatasi(f.tarih, faaliyetTarihSiniri(tur.get(f.kod), aday));
    return neden ? [{ adim: 2, ad: ad(f.id), aciklama: 'Faaliyetin tarihi geçersiz', nedenler: [neden], hedef: `faaliyet-${f.id}` }] : [];
  });
  const kosullar = (rapor?.kosulSonuclari ?? [])
    .filter((/** @type {any} */ k) => !k.saglandi && !beyanKosuluMu(k))
    .map((/** @type {any} */ k) => ({
      adim: 2,
      ad: `Madde ${k.maddeNo}`,
      aciklama: k.aciklama,
      nedenler: [
        ...(k.eksik > 0 ? [k.mesaj] : []),
        ...eksikNedenleri(k),
        ...(k.detay?.tarihAnalizi?.eserler.length > 0 ? tarihAnaliziSatirlari(k.detay.tarihAnalizi, ad) : []),
        ...(k.detay?.uymayanlar ?? []).map((/** @type {any} */ u) => `${ad(u.id)}: ${u.nedenler.join(', ')}`),
      ],
      hedef: `kosul-${k.maddeNo}`,
    }));
  return [...tarihliler, ...kosullar];
}

/**
 * Adımın kendi eksikleri. 1. adım kadro ve alan, 2. adım tarihler ve beyan koşulları, 3. adım faaliyetlerle
 * sağlanan koşullar. Rapor yoksa (hesaplama hatası) koşullar listelenmez; hata Sonuç adımında gösterilir.
 * @param {number} adim
 * @param {EksikGirdisi} girdi
 * @returns {Eksik[]}
 */
export function adimEksikleri(adim, girdi) {
  if (adim === 0) return kadroEksikleri(girdi.aday);
  if (adim === 1) {
    const kosullar = (girdi.rapor?.kosulSonuclari ?? []).filter((/** @type {any} */ k) => !k.saglandi && beyanKosuluMu(k));
    return [...tarihEksikleri(girdi.aday), ...kosullar.map(beyanEksigi)];
  }
  return adim === 2 ? faaliyetEksikleri(girdi) : [];
}

/**
 * Eksiklerin kısa adları, yinelenmeden (aynı maddenin iki koşulu olabilir).
 * @param {Eksik[]} eksikler
 */
export const eksikAdlari = (eksikler) => [...new Set(eksikler.map((e) => e.ad))];
