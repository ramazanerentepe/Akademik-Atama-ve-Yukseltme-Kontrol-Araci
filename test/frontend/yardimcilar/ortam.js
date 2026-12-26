// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Arayüz testleri için ortak yardımcılar: kural seti örneği, sayfa yükleme, sahte fetch ve DOM sorguları.
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { vi } from 'vitest';

const kok = fileURLToPath(new NodeURL('../../../', import.meta.url));

/**
 * Gerçek seed verisinden üretilmiş kural seti JSON'u (sunucunun /api/kural-seti yanıtıyla aynı biçim).
 * Her çağrıda yeni kopya için `kuralSetiKopya()` kullanılır.
 */
const KURAL_SETI_METNI = readFileSync(`${kok}test/frontend/yardimcilar/kuralSeti.json`, 'utf8');
export const kuralSeti = JSON.parse(KURAL_SETI_METNI);
export const kuralSetiKopya = () => JSON.parse(KURAL_SETI_METNI);

/** @param {string} kod */
export const turBul = (kod) => {
  const tur = kuralSeti.faaliyetTurleri.find((t) => t.kod === kod);
  if (!tur) throw new Error(`Seed verisinde tür yok: ${kod}`);
  return tur;
};

export const KAYIT_ANAHTARI = 'akademik-puan-kayit';

/**
 * `frontend/<ad>.html` gövdesini belgeye yükler (sayfa betiği ayrıca `baslat()` ile çalıştırılır).
 * @param {'index'|'hesapla'} ad
 */
export function sayfaYukle(ad) {
  const html = readFileSync(`${kok}frontend/${ad}.html`, 'utf8');
  const belge = new DOMParser().parseFromString(html, 'text/html');
  document.title = belge.title;
  document.body.innerHTML = belge.body.innerHTML;
}

/** @param {unknown} govde @param {number} [durum] */
export function yanit(govde, durum = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(govde), { status: durum, headers: { 'Content-Type': 'application/json' } }),
  );
}

/** Her istekte verilen kural setini döndüren sahte fetch'i kurar. */
export function fetchKur(govde = kuralSeti) {
  const sahte = vi.fn(() => yanit(govde));
  vi.stubGlobal('fetch', sahte);
  return sahte;
}

/** Bekleyen promise ve zamanlayıcı geri çağrılarını boşaltır. */
export const bekle = (ms = 0) => new Promise((coz) => setTimeout(coz, ms));

/** Koşul sağlanana kadar bekler (en çok ~2 sn). */
export async function bekleyene(kosul) {
  for (let i = 0; i < 200; i += 1) {
    const sonuc = kosul();
    if (sonuc) return sonuc;
    await bekle(10);
  }
  throw new Error('Beklenen durum oluşmadı');
}

/** Öğenin erişilebilir adı (aria-label, aria-labelledby ya da metin). */
export function erisilebilirAd(oge) {
  if (oge.hasAttribute('aria-label')) return oge.getAttribute('aria-label').trim();
  const kimlikler = oge.getAttribute('aria-labelledby');
  if (kimlikler) {
    return kimlikler
      .split(/\s+/)
      .map((k) => document.getElementById(k)?.textContent ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (oge.id) {
    const etiket = document.querySelector(`label[for="${oge.id}"]`);
    if (etiket) return etiketMetni(etiket);
  }
  const sarmalayan = oge.closest('label');
  if (sarmalayan) return etiketMetni(sarmalayan);
  return oge.textContent.replace(/\s+/g, ' ').trim();
}

/** Etiket metni; aria-hidden parçalar (zorunlu yıldızı) sayılmaz. */
function etiketMetni(etiket) {
  const kopya = etiket.cloneNode(true);
  kopya.querySelectorAll('[aria-hidden="true"], input, select').forEach((o) => o.remove());
  return kopya.textContent.replace(/\s+/g, ' ').trim();
}

/** Öğenin erişilebilir açıklaması (aria-describedby). */
export function erisilebilirAciklama(oge) {
  return (oge.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((k) => document.getElementById(k)?.textContent ?? '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Gizli atası olmayan öğe mi? (jsdom yerleşim yapmaz; hidden ve .suzgec-gizli denetlenir) */
export function gorunurMu(oge) {
  for (let o = oge; o; o = o.parentElement) {
    if (o.hidden || o.classList?.contains('suzgec-gizli')) return false;
  }
  return true;
}

/**
 * Ada göre görünür düğmeyi bulur (button ya da role="button"/menuitem/option). Ad metin ya da RegExp olabilir.
 * @param {string|RegExp} ad
 * @param {ParentNode} [kap]
 */
export function dugmeler(ad, kap = document) {
  return [...kap.querySelectorAll('button, [role="button"], [role="menuitem"], [role="option"], summary, a.dugme')]
    .filter(gorunurMu)
    .filter((d) => (ad instanceof RegExp ? ad.test(erisilebilirAd(d)) : erisilebilirAd(d) === ad));
}

/** @param {string|RegExp} ad @param {ParentNode} [kap] */
export function dugme(ad, kap = document) {
  const bulunan = dugmeler(ad, kap);
  if (bulunan.length !== 1) throw new Error(`"${ad}" adlı ${bulunan.length} düğme bulundu`);
  return bulunan[0];
}

/** @param {string|RegExp} ad @param {ParentNode} [kap] */
export const dugmeVarMi = (ad, kap = document) => dugmeler(ad, kap).length > 0;

/**
 * Etikete göre form alanı bulur.
 * @param {string|RegExp} ad
 */
export function alan(ad, kap = document) {
  const bulunan = [...kap.querySelectorAll('input, select, textarea')]
    .filter(gorunurMu)
    .filter((g) => g.type !== 'file')
    .filter((g) => (ad instanceof RegExp ? ad.test(erisilebilirAd(g)) : erisilebilirAd(g) === ad));
  if (bulunan.length !== 1) throw new Error(`"${ad}" etiketli ${bulunan.length} alan bulundu`);
  return bulunan[0];
}

/** @param {string|RegExp} ad */
export const alanVarMi = (ad, kap = document) => {
  try {
    alan(ad, kap);
    return true;
  } catch {
    return false;
  }
};

/** Metin içeren görünür öğeler (yaprak öğe düzeyinde). */
export function metinBul(desen, kap = document) {
  return [...kap.querySelectorAll('body *, :scope *')]
    .filter((o) => o.children.length === 0 || [...o.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
    .filter(gorunurMu)
    .filter((o) => {
      const m = o.textContent.replace(/\s+/g, ' ').trim();
      return desen instanceof RegExp ? desen.test(m) : m === desen;
    });
}

/** Girdiye değer yazar ve input/change olaylarını tetikler. */
export function yaz(girdi, deger) {
  girdi.value = deger;
  girdi.dispatchEvent(new Event('input', { bubbles: true }));
  girdi.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Onay kutusunu tıklar. */
export function isaretle(girdi) {
  girdi.click();
}

/** Dosya girdisine dosya verir ve change olayını tetikler. */
export function dosyaSec(girdi, icerik, ad = 'kayit.json') {
  const dosya = new File([icerik], ad, { type: 'application/json' });
  Object.defineProperty(girdi, 'files', { value: [dosya], configurable: true });
  girdi.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Kayıtlı durumu okur. */
export const kayitOku = () => JSON.parse(localStorage.getItem(KAYIT_ANAHTARI));

/** @param {any} kayit */
export const kayitYaz = (kayit) => localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(kayit));

/** Açık pencere (dialog[open]) ya da null. */
export const acikPencere = () => document.querySelector('dialog[open]');

/** Doçent ve Dr. öğretim üyesinde 2. adımın bütün beyan koşullarını sağlayan beyanlar (adım kilidini açar). */
export const TAM_BEYANLAR = Object.freeze({
  ARGE_PROJESI: true,
  ARGE_KAYNAK: 'TUBITAK',
  ARGE_PROJE_ADI: 'Örnek proje',
  ARGE_ROL: 'yurutucu',
  ARGE_EKIP: 'Aday (yürütücü)',
  ARGE_BASLANGIC: '2024-01-01',
  ARGE_DURUM: 'devam',
  DERS_VEYA_TEZ: true,
  DERS_VEYA_TEZ_ACIKLAMA: 'Lisans dersleri',
  DIL_SINAVI: 'YDS',
  DIL_SINAV_TARIHI: '2026-04-05',
  DIL_PUANI: 80,
});

/** `ornekler/` klasöründeki hesap dosyası. @param {string} ad uzantısız dosya adı */
export const ornekKayit = (ad) => JSON.parse(readFileSync(`${kok}ornekler/${ad}.json`, 'utf8'));
