// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Yönetim sayfası testleri için ortak yardımcılar: sayfa açma, sahte sunucu ve oturum sıfırlama.
import { vi } from 'vitest';
import { adminOturumunuSifirla } from '../../../frontend/js/admin/oturum.js';
import { dinlemeleriBirak } from '../../../frontend/js/admin/veriDeposu.js';
import { duzenleriKapat } from '../../../frontend/js/admin/duzen.js';
import { kuralSetiKopya, sayfaYukle, yanit } from './ortam.js';

export const ANAHTAR = 'akademik-puan-admin';

/** Her testten önce: modül düzeyindeki oturum, önbellek ve dinlemeler temizlenir, adres köke döner. */
export function adminOrtaminiSifirla() {
  duzenleriKapat();
  dinlemeleriBirak();
  adminOturumunuSifirla();
  document.documentElement.removeAttribute('data-oturum');
  window.history.replaceState(null, '', '/');
}

/**
 * Yönetim sayfasını adresiyle birlikte yükler ve betiğini başlatır.
 * @param {string} dosya `frontend/admin/` altındaki dosya adı (uzantısız)
 * @param {(s?: any) => any} baslat sayfa betiğinin baslat fonksiyonu
 * @param {{ adres?: string }} [secenekler]
 */
export async function adminSayfasiAc(dosya, baslat, { adres } = {}) {
  window.history.replaceState(null, '', adres ?? (dosya === 'index' ? '/admin/' : `/admin/${dosya}.html`));
  sayfaYukle(`admin/${dosya}`);
  const git = vi.fn();
  const sonuc = baslat({ git });
  await sonuc?.hazir;
  return { ...sonuc, git };
}

/**
 * Kural seti sunucusunu taklit eder: GET kural setini verir; yazma uçları kayıtlı istekleri tutar ve ya `hata` ile
 * reddeder ya da değişikliği uygulayıp güncel kural setini döner.
 * @param {{ hata?: { govde: any, durum?: number } }} [secenekler]
 */
export function kuralSetiSunucusu({ hata } = {}) {
  const durum = kuralSetiKopya();
  const yazmalar = [];
  const fetchSahte = vi.fn((yol, secenek = {}) => {
    const method = secenek.method ?? 'GET';
    if (method === 'GET') return yanit(durum);
    const govde = JSON.parse(secenek.body);
    yazmalar.push({ yol, method, govde, yetki: secenek.headers?.Authorization });
    if (hata) return yanit(hata.govde, hata.durum ?? 400);
    const [, , , kaynak, id] = yol.split('/');
    if (kaynak === 'puan-secenekleri') {
      for (const t of durum.faaliyetTurleri) for (const s of t.secenekler) if (s.id === Number(id)) s.puan = govde.puan;
    } else if (kaynak === 'faaliyet-turleri') {
      const t = durum.faaliyetTurleri.find((x) => x.id === Number(id));
      if (govde.aktif !== undefined) t.aktif = govde.aktif;
      if (govde.yontemParametreleri) Object.assign(t.yontemParametreleri, structuredClone(govde.yontemParametreleri));
    } else if (kaynak === 'yazar-carpanlari') {
      durum.yazarCarpanlari = govde.map((s, i) => ({ id: i + 1, ...s }));
    } else if (kaynak === 'tavanlar') {
      Object.assign(durum.tavanlar.find((x) => x.id === Number(id)).parametreler, govde.parametreler);
    } else if (kaynak === 'kosullar') {
      const k = durum.kosullar.find((x) => x.id === Number(id));
      if (govde.parametreler) {
        for (const [a, d] of Object.entries(govde.parametreler)) {
          k.parametreler[a] = d && typeof d === 'object' ? { ...k.parametreler[a], ...d } : d;
        }
      }
      if (govde.mesajSablonu !== undefined) k.mesajSablonu = govde.mesajSablonu;
    }
    return yanit(durum);
  });
  vi.stubGlobal('fetch', fetchSahte);
  return { yazmalar, fetchSahte, durum };
}

/** Bildirim alanındaki metin ('' yoksa). */
export const bildirimMetni = () => document.getElementById('bildirimler')?.textContent ?? '';

/** Enter tuşu olayı gönderir. */
export function tusBas(oge, tus) {
  oge.dispatchEvent(new KeyboardEvent('keydown', { key: tus, bubbles: true, cancelable: true }));
}

/** Formu gönderir (submit düğmesine tıklama; jsdom requestSubmit desteklenir). */
export function gonder(form) {
  form.requestSubmit();
}
