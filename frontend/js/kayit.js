// @ts-check

/**
 * Kullanıcının girdiği verilerin yerel kaydı: saf reducer, doğrulama ve localStorage'a yazan depo.
 * Anahtar ve biçim (`akademik-puan-kayit`, surum 1) eski arayüzle aynıdır; mevcut kayıtlar çalışmaya devam eder.
 * Hiçbir veri sunucuya gönderilmez.
 */

export const ANAHTAR = 'akademik-puan-kayit';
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

/** @param {Object<string, any>} [alanlar] */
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
 * Eylemde `damga` (güncel kural seti sürümü) varsa kayıt bu sürümle damgalanır; böylece kaydın en son
 * hangi kural setiyle düzenlendiği bilinir. YUKLE ve SIFIRLA kendi damgasını belirler; YENI_HESAP temiz
 * başlar ama güncel damgayı alır.
 * @param {any} durum
 * @param {any} eylem
 * @returns {any}
 */
export function kayitReducer(durum, eylem) {
  const yeni = eylemUygula(durum, eylem);
  if (!eylem.damga || eylem.tur === 'YUKLE' || eylem.tur === 'SIFIRLA') return yeni;
  return { ...yeni, kuralSetiGuncellenme: eylem.damga };
}

/**
 * @param {any} durum
 * @param {any} eylem
 */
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
        faaliyetler: durum.faaliyetler.map((/** @type {any} */ f) => (f.id === eylem.id ? { ...f, ...eylem.alanlar } : f)),
      };
    case 'FAALIYET_SIL':
      return { ...durum, faaliyetler: durum.faaliyetler.filter((/** @type {any} */ f) => f.id !== eylem.id) };
    case 'GERI_YUKLE': {
      // Silinen kaydı özgün kimliği ve sırasıyla geri koyar; kimlik zaten varsa dokunmaz.
      if (durum.faaliyetler.some((/** @type {any} */ f) => f.id === eylem.faaliyet.id)) return durum;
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
      return {
        ...durum,
        faaliyetler: durum.faaliyetler.filter((/** @type {any} */ f) => f.kod === '' || gecerli.has(f.kod)),
      };
    }
    case 'SURUM_DAMGALA':
      return durum;
    default:
      return durum;
  }
}

/** @param {unknown} x @returns {x is Object<string, any>} */
function nesneMi(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

/**
 * Ayrıştırılmış JSON'u doğrular ve eksik isteğe bağlı alanları varsayılanla doldurur. Geçersizse null döner.
 * @param {unknown} ham
 * @returns {any|null}
 */
export function durumDogrula(ham) {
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

/** localStorage'daki kaydı okur; yoksa, bozuksa ya da erişilemezse boş durum döner. */
export function kayitOku() {
  try {
    const metin = localStorage.getItem(ANAHTAR);
    if (!metin) return baslangicDurumu();
    return durumDogrula(JSON.parse(metin)) ?? baslangicDurumu();
  } catch {
    return baslangicDurumu();
  }
}

/** @param {any} durum */
function kayitYaz(durum) {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify(durum));
  } catch {
    // Kota dolu ya da gizli mod: kayıt yalnızca bellekte kalır.
  }
}

/**
 * Sayfa ömrü boyunca tek kayıt örneği. `gonder` reducer'ı uygular, sonucu localStorage'a yazar ve aboneleri uyarır.
 * @param {() => string|null} [guncelSurumAl] yüklü kural setinin sürümü; varsa her düzenleme bu sürümle damgalanır
 */
export function kayitDeposuOlustur(guncelSurumAl = () => null) {
  let durum = kayitOku();
  /** @type {Set<(durum: any, eylem: any) => void>} */
  const dinleyiciler = new Set();

  return {
    get durum() {
      return durum;
    },
    /** @param {any} eylem */
    gonder(eylem) {
      const surum = guncelSurumAl();
      const yeni = kayitReducer(durum, surum ? { ...eylem, damga: surum } : eylem);
      if (yeni === durum) return;
      durum = yeni;
      kayitYaz(durum);
      dinleyiciler.forEach((d) => d(durum, eylem));
    },
    /** @param {(durum: any, eylem: any) => void} dinleyici @returns {() => void} */
    abone(dinleyici) {
      dinleyiciler.add(dinleyici);
      return () => dinleyiciler.delete(dinleyici);
    },
  };
}

/**
 * Başlangıç sayfasında "Kaldığın yerden devam et" ve onay penceresinin ölçütü.
 * @param {any} durum
 */
export function kayitVarMi(durum) {
  return Boolean(durum.aday.kadro) || durum.faaliyetler.length > 0;
}
