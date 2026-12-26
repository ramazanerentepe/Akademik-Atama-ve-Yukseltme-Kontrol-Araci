// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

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

/** @param {unknown} x @param {string} varsayilan */
function metinVeya(x, varsayilan) {
  return typeof x === 'string' ? x : varsayilan;
}

/** @param {unknown} x @returns {string|null} */
function metinVeyaNull(x) {
  return typeof x === 'string' ? x : null;
}

/** @param {unknown} x @param {number} varsayilan */
function sayiVeya(x, varsayilan) {
  return typeof x === 'number' && Number.isFinite(x) ? x : varsayilan;
}

/**
 * Beyana dayalı kurallarla gelen isteğe bağlı alanlar: yalnız kayıtta varsa normalleştirilir, böylece
 * eski kayıtlar olduğu gibi kalır. Metin olmayan `eserKimligi` / `atifYapanYayin` atılır,
 * `tekIsimli` ve `adetteKullan` mantıksal değere çevrilir, metin olmayan jüri üyesi adları atılır.
 * @param {Object<string, any>} f
 * @param {Object<string, any>} ozellikler
 */
function istegeBagliAlanlar(f, ozellikler) {
  /** @type {Object<string, any>} */
  const ek = {};
  if (typeof f.eserKimligi === 'string') ek.eserKimligi = f.eserKimligi;
  if ('atifYapanYayin' in ozellikler && typeof ozellikler.atifYapanYayin !== 'string') delete ozellikler.atifYapanYayin;
  for (const ad of ['tekIsimli', 'adetteKullan']) {
    if (ad in ozellikler) ozellikler[ad] = ozellikler[ad] === true;
  }
  for (const ad of Object.keys(ozellikler)) {
    if (/^juriUyesi\d+$/.test(ad) && typeof ozellikler[ad] !== 'string') delete ozellikler[ad];
  }
  return ek;
}

/**
 * Faaliyet alanlarının tiplerini normalleştirir; bozuk değer varsayılana düşer, kayıt reddedilmez.
 * @param {Object<string, any>} f
 */
function faaliyetNormalle(f) {
  const { eserKimligi, ...geri } = f;
  const ozellikler = nesneMi(f.ozellikler) ? { ...f.ozellikler } : {};
  return {
    ...geri,
    ...istegeBagliAlanlar(f, ozellikler),
    id: f.id,
    kod: f.kod,
    baslik: metinVeya(f.baslik, ''),
    secenek: metinVeyaNull(f.secenek),
    tarih: metinVeya(f.tarih, ''),
    yazarSayisi: sayiVeya(f.yazarSayisi, 1),
    yazarSirasi: sayiVeya(f.yazarSirasi, 1),
    miktar: sayiVeya(f.miktar, 1),
    baslicaEser: f.baslicaEser === true,
    ozellikler,
  };
}

/**
 * Ayrıştırılmış JSON'u doğrular, alan tiplerini normalleştirir ve eksik isteğe bağlı alanları varsayılanla
 * doldurur. Yapısı tanınmıyorsa (sürüm, aday, faaliyet listesi, faaliyet kimliği ve kodu) null döner;
 * bozuk tekil alan değerleri varsayılana düşer.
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
  const a = ham.aday;
  return {
    surum: 1,
    kuralSetiGuncellenme: metinVeyaNull(ham.kuralSetiGuncellenme),
    aday: {
      ...a,
      kadro: metinVeyaNull(a.kadro),
      temelAlan: metinVeyaNull(a.temelAlan),
      doktoraTarihi: metinVeya(a.doktoraTarihi, ''),
      docentlikTarihi: metinVeya(a.docentlikTarihi, ''),
      sonAtamaTarihi: metinVeya(a.sonAtamaTarihi, ''),
      beyanlar: nesneMi(a.beyanlar) ? { ...a.beyanlar } : {},
    },
    faaliyetler: ham.faaliyetler.map(faaliyetNormalle),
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
    /**
     * localStorage'ı yeniden okur (bfcache dönüşü, başka sekmede değişiklik). Kayıt değiştiyse durum yenilenir
     * ve aboneler `TAZELE` eylemiyle uyarılır; değişmediyse hiçbir şey olmaz.
     * @returns {boolean} durum değiştiyse true
     */
    tazele() {
      const taze = kayitOku();
      if (JSON.stringify(taze) === JSON.stringify(durum)) return false;
      durum = taze;
      dinleyiciler.forEach((d) => d(durum, { tur: 'TAZELE' }));
      return true;
    },
    /** @param {(durum: any, eylem: any) => void} dinleyici @returns {() => void} */
    abone(dinleyici) {
      dinleyiciler.add(dinleyici);
      return () => dinleyiciler.delete(dinleyici);
    },
  };
}

/**
 * Depoyu sayfa dışı değişikliklerle eşler: bfcache'ten dönüşte (`pageshow`, `persisted`) ve başka sekmede
 * kayıt değişince (`storage`) localStorage yeniden okunur; aboneler (sayfa çizimi) `TAZELE` ile uyarılır.
 * @param {{ tazele: () => boolean }} kayit
 */
export function kayitSenkronla(kayit) {
  window.addEventListener('pageshow', (/** @type {PageTransitionEvent} */ olay) => {
    if (olay.persisted) kayit.tazele();
  });
  window.addEventListener('storage', (olay) => {
    // `key` null: başka sekmede localStorage tümden temizlendi.
    if (olay.key === ANAHTAR || olay.key === null) kayit.tazele();
  });
}

/**
 * Başlangıç sayfasında "Kaldığın yerden devam et" ve onay penceresinin ölçütü.
 * @param {any} durum
 */
export function kayitVarMi(durum) {
  return Boolean(durum.aday.kadro) || durum.faaliyetler.length > 0;
}
