import { useCallback, useEffect, useReducer, useRef } from 'react';
import { bugunMetni } from '../tarih.js';

const ANAHTAR = 'akademik-puan-kayit';
export const SURUM_UYARISI = 'Bu kayıt farklı bir kural seti sürümüyle oluşturulmuş, sonuçlar değişebilir.';

function bosAday() {
  return {
    kadro: null,
    temelAlan: null,
    doktoraTarihi: '',
    docentlikTarihi: '',
    sonAtamaTarihi: '',
    beyanlar: {},
  };
}

/** Boş (ilk açılış) durumu. */
export function baslangicDurumu() {
  return { surum: 1, kuralSetiGuncellenme: null, aday: bosAday(), faaliyetler: [] };
}

function yeniId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function bosFaaliyet(alanlar) {
  return {
    kod: '',
    baslik: '',
    secenek: null,
    tarih: '',
    yazarSayisi: 1,
    yazarSirasi: 1,
    miktar: 1,
    baslicaEser: false,
    ozellikler: {},
    ...alanlar,
    id: yeniId(),
  };
}

/**
 * Eylemde `damga` (güncel kural seti sürümü) varsa kayıt bu sürümle damgalanır; böylece kayıt
 * en son hangi kural setiyle düzenlendiği bilinir. YUKLE ve SIFIRLA kendi damgasını belirler; YENI_HESAP temiz başlar ama güncel damgayı alır.
 */
export function kayitReducer(durum, eylem) {
  const yeni = eylemUygula(durum, eylem);
  if (!eylem.damga || eylem.tur === 'YUKLE' || eylem.tur === 'SIFIRLA') return yeni;
  return { ...yeni, kuralSetiGuncellenme: eylem.damga };
}

function eylemUygula(durum, eylem) {
  switch (eylem.tur) {
    case 'ADAY_GUNCELLE':
      return { ...durum, aday: { ...durum.aday, ...eylem.alanlar } };
    case 'BEYAN_GUNCELLE':
      return {
        ...durum,
        aday: { ...durum.aday, beyanlar: { ...durum.aday.beyanlar, [eylem.anahtar]: eylem.deger } },
      };
    case 'FAALIYET_EKLE':
      return { ...durum, faaliyetler: [...durum.faaliyetler, bosFaaliyet(eylem.faaliyet)] };
    case 'FAALIYET_GUNCELLE':
      return {
        ...durum,
        faaliyetler: durum.faaliyetler.map((f) => (f.id === eylem.id ? { ...f, ...eylem.alanlar } : f)),
      };
    case 'FAALIYET_SIL':
      return { ...durum, faaliyetler: durum.faaliyetler.filter((f) => f.id !== eylem.id) };
    case 'GERI_YUKLE': {
      // Silinen kaydı özgün kimliği ve sırasıyla geri koyar; kimlik zaten varsa dokunmaz.
      if (durum.faaliyetler.some((f) => f.id === eylem.faaliyet.id)) return durum;
      const liste = [...durum.faaliyetler];
      liste.splice(Math.min(Math.max(eylem.sira ?? liste.length, 0), liste.length), 0, { ...eylem.faaliyet });
      return { ...durum, faaliyetler: liste };
    }
    case 'YUKLE':
      return eylem.durum;
    case 'SIFIRLA':
      return baslangicDurumu();
    case 'YENI_HESAP':
      // Boş durumla başlar; eylemdeki `damga` (güncel kural seti sürümü) kayda yazılır.
      return baslangicDurumu();
    case 'GECERSIZLERI_KALDIR': {
      // Kodu `gecerliKodlar` içinde olmayan faaliyetleri siler; henüz tür seçilmemiş ('') kayda dokunmaz.
      const gecerli = new Set(eylem.gecerliKodlar);
      return { ...durum, faaliyetler: durum.faaliyetler.filter((f) => f.kod === '' || gecerli.has(f.kod)) };
    }
    case 'SURUM_DAMGALA':
      return durum;
    default:
      return durum;
  }
}

function nesneMi(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

/**
 * Ayrıştırılmış JSON'u doğrular ve eksik isteğe bağlı alanları varsayılanla doldurur.
 * Geçersizse null döner.
 */
function durumDogrula(ham) {
  if (!nesneMi(ham) || ham.surum !== 1 || !nesneMi(ham.aday) || !Array.isArray(ham.faaliyetler)) {
    return null;
  }
  for (const f of ham.faaliyetler) {
    if (!nesneMi(f) || typeof f.id !== 'string' || typeof f.kod !== 'string') return null;
  }
  const varsayilan = baslangicDurumu();
  return {
    surum: 1,
    kuralSetiGuncellenme: typeof ham.kuralSetiGuncellenme === 'string' ? ham.kuralSetiGuncellenme : null,
    aday: {
      ...varsayilan.aday,
      ...ham.aday,
      beyanlar: nesneMi(ham.aday.beyanlar) ? ham.aday.beyanlar : {},
    },
    faaliyetler: ham.faaliyetler.map((f) => ({ ...f })),
  };
}

function kayitOku() {
  try {
    const metin = localStorage.getItem(ANAHTAR);
    if (!metin) return baslangicDurumu();
    return durumDogrula(JSON.parse(metin)) ?? baslangicDurumu();
  } catch {
    return baslangicDurumu();
  }
}

function dosyaMetni(dosya) {
  return new Promise((coz, red) => {
    const okuyucu = new FileReader();
    okuyucu.onload = () => coz(String(okuyucu.result));
    okuyucu.onerror = () => red(okuyucu.error);
    okuyucu.readAsText(dosya);
  });
}

/**
 * Kullanıcının girdiği verileri tarayıcıda (localStorage) saklar, JSON olarak indirir ve yükler.
 * Hiçbir veri sunucuya gönderilmez.
 * @param {string|null} [guncelSurum] Yüklü kural setinin sürümü; verilirse her düzenleme kaydı bu sürümle damgalar.
 */
export function useYerelKayit(guncelSurum) {
  const [durum, dispatch] = useReducer(kayitReducer, undefined, kayitOku);
  const gonder = useCallback(
    (eylem) => dispatch(guncelSurum ? { ...eylem, damga: guncelSurum } : eylem),
    [guncelSurum],
  );
  const durumRef = useRef(durum);
  durumRef.current = durum;

  useEffect(() => {
    try {
      localStorage.setItem(ANAHTAR, JSON.stringify(durum));
    } catch {
      // Kota dolu ya da gizli mod: kayıt yalnızca bellekte kalır.
    }
  }, [durum]);

  const jsonIndir = useCallback((kuralSetiGuncellenme) => {
    const icerik = JSON.stringify({ ...durumRef.current, kuralSetiGuncellenme: kuralSetiGuncellenme ?? null }, null, 2);
    const url = URL.createObjectURL(new Blob([icerik], { type: 'application/json' }));
    const baglanti = document.createElement('a');
    baglanti.href = url;
    baglanti.download = `akademik-puan-${bugunMetni()}.json`;
    document.body.appendChild(baglanti);
    try {
      baglanti.click();
    } finally {
      baglanti.remove();
      // İndirme başlamadan URL geçersiz olmasın diye bir sonraki turda serbest bırakılır.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }, []);

  /**
   * @param {File} dosya
   * @param {string|null} [guncelSurum] Güncel kural seti sürümü; verilirse ve dosyadakinden farklıysa uyarı döner.
   */
  const jsonYukle = useCallback(async (dosya, guncelSurum) => {
    let yeni;
    try {
      yeni = durumDogrula(JSON.parse(await dosyaMetni(dosya)));
    } catch {
      yeni = null;
    }
    if (!yeni) throw new Error('Dosya okunamadı');
    dispatch({ tur: 'YUKLE', durum: yeni });
    const uyari = guncelSurum !== undefined && yeni.kuralSetiGuncellenme !== guncelSurum ? SURUM_UYARISI : null;
    return { uyari };
  }, []);

  return { durum, gonder, jsonIndir, jsonYukle };
}
