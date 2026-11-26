import { useCallback, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KuralSeti } from '@akademik-puan/hesaplama';
import { apiIstek } from './istemci.js';

const BES_DAKIKA = 5 * 60 * 1000;

// Modül düzeyinde sabit: TanStack aynı veri için sonucu önbellekler, böylece KuralSeti
// bir kez kurulur ve tüm kullanıcılar aynı nesneyi paylaşır. Kurulum hatası sorgu hatası olur.
function kuralSetiSec(veri) {
  try {
    return { veri, kuralSeti: KuralSeti.jsondanOlustur(veri) };
  } catch (err) {
    const hata = new Error('Kural seti geçersiz.');
    hata.durum = 0;
    hata.mesaj = err?.message ?? 'Kural seti geçersiz.';
    throw hata;
  }
}

/**
 * Sunucudaki kural setini yükler ve hesaplama paketinin KuralSeti nesnesine çevirir.
 */
export function useKuralSeti() {
  const sorgu = useQuery({
    queryKey: ['kural-seti'],
    queryFn: () => apiIstek('/api/kural-seti'),
    select: kuralSetiSec,
    staleTime: BES_DAKIKA,
  });

  return {
    veri: sorgu.data?.veri ?? null,
    kuralSeti: sorgu.data?.kuralSeti ?? null,
    yukleniyor: sorgu.isPending,
    hata: sorgu.error ?? null,
    yenidenDene: () => sorgu.refetch(),
  };
}

const OTURUM_ANAHTARI = 'akademik-puan-admin';
const SURE_DOLDU_MESAJI = 'Oturum süresi doldu, yeniden giriş yapın';

// Oturum durumu modül düzeyinde tutulur; böylece her bileşen ve istek aynı token'ı görür.
const dinleyiciler = new Set();
let oturumMesaji = '';

function tokenOku() {
  try {
    return sessionStorage.getItem(OTURUM_ANAHTARI) ?? '';
  } catch {
    return '';
  }
}

function tokenYaz(token) {
  try {
    if (token) sessionStorage.setItem(OTURUM_ANAHTARI, token);
    else sessionStorage.removeItem(OTURUM_ANAHTARI);
  } catch {
    // Depolama kullanılamıyorsa token kaydedilemez; oturum yenilemede kaybolur.
  }
}

function bildir() {
  dinleyiciler.forEach((dinleyici) => dinleyici());
}

function abone(dinleyici) {
  dinleyiciler.add(dinleyici);
  return () => dinleyiciler.delete(dinleyici);
}

function oturumuKapat(mesaj) {
  tokenYaz('');
  oturumMesaji = mesaj;
  bildir();
}

/**
 * Admin oturumu: token `sessionStorage`'da tutulur, tarayıcı kapanınca oturum biter.
 * `oturumMesaji`, oturumun kendiliğinden kapandığı durumda giriş sayfasında gösterilir.
 */
export function useAdminOturum() {
  const token = useSyncExternalStore(abone, tokenOku);
  const mesaj = useSyncExternalStore(abone, () => oturumMesaji);

  return {
    token,
    oturumMesaji: mesaj,
    /** @param {string} eposta @param {string} sifre */
    async girisYap(eposta, sifre) {
      const yanit = await apiIstek('/api/admin/giris', { method: 'POST', govde: { eposta, sifre } });
      tokenYaz(yanit.token);
      oturumMesaji = '';
      bildir();
    },
    cikisYap() {
      oturumuKapat('');
    },
  };
}

/**
 * Admin uçlarına token'lı istek atan fonksiyon döndürür. Herhangi bir istek 401 dönerse
 * oturum silinir; AdminKorumasi kullanıcıyı iletiyle birlikte girişe yönlendirir.
 */
export function useAdminIstek() {
  return useCallback(async (/** @type {string} */ yol, secenekler = {}) => {
    try {
      return await apiIstek(yol, { ...secenekler, token: tokenOku() });
    } catch (err) {
      if (err?.durum === 401) oturumuKapat(SURE_DOLDU_MESAJI);
      throw err;
    }
  }, []);
}
