import { useCallback, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

// sessionStorage okunamaz ya da yazılamazsa (gizli mod, kota, politika) token sekme ömrü boyunca bellekte tutulur.
let bellekToken = '';

function tokenOku() {
  try {
    const kayitli = sessionStorage.getItem(OTURUM_ANAHTARI);
    if (kayitli) return kayitli;
  } catch {
    // Bellekteki token kullanılır.
  }
  return bellekToken;
}

function tokenYaz(token) {
  bellekToken = '';
  try {
    if (token) sessionStorage.setItem(OTURUM_ANAHTARI, token);
    else sessionStorage.removeItem(OTURUM_ANAHTARI);
  } catch {
    bellekToken = token;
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
      if (typeof yanit?.token !== 'string' || !yanit.token) {
        const hata = new Error('Geçersiz yanıt');
        hata.durum = 0;
        hata.mesaj = 'Geçersiz yanıt';
        throw hata;
      }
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
    const kullanilan = tokenOku();
    try {
      return await apiIstek(yol, { ...secenekler, token: kullanilan });
    } catch (err) {
      // Eski token'dan gelen geç 401, yeni oturumu kapatmamalıdır.
      if (err?.durum === 401 && tokenOku() === kullanilan) oturumuKapat(SURE_DOLDU_MESAJI);
      throw err;
    }
  }, []);
}

/** Yalnızca testler için: modül düzeyindeki oturum durumunu sıfırlar. */
export function adminOturumunuSifirla() {
  bellekToken = '';
  oturumMesaji = '';
  bildir();
}

/**
 * Yönetim görünümündeki kural seti: pasif faaliyet türleri de dahildir.
 */
export function useAdminKuralSeti() {
  const istek = useAdminIstek();
  const sorgu = useQuery({
    queryKey: ['admin-kural-seti'],
    queryFn: () => istek('/api/admin/kural-seti'),
  });

  return {
    veri: sorgu.data ?? null,
    yukleniyor: sorgu.isPending,
    hata: sorgu.error ?? null,
    yenidenDene: () => sorgu.refetch(),
  };
}

/**
 * Admin yazma isteği için mutation. Gövde `mutateAsync(govde)` ile verilir. Başarıda sunucunun döndürdüğü
 * güncel yönetim kural seti önbelleğe yazılır; hem yönetim hem herkese açık kural seti sorgusu geçersiz
 * kılınır, böylece site yeni katsayıyla hesaplar. Hata `err.mesaj` (ve varsa `err.ayrinti`) taşır.
 * @param {string} yol
 * @param {string} [method]
 */
export function useAdminGuncelle(yol, method = 'PATCH') {
  const istek = useAdminIstek();
  const istemci = useQueryClient();
  return useMutation({
    mutationFn: (/** @type {unknown} */ govde) => istek(yol, { method, govde }),
    onSuccess: (yanit) => {
      if (yanit && typeof yanit === 'object') istemci.setQueryData(['admin-kural-seti'], yanit);
      istemci.invalidateQueries({ queryKey: ['admin-kural-seti'] });
      istemci.invalidateQueries({ queryKey: ['kural-seti'] });
    },
  });
}
