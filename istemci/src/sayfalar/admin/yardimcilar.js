/** Sayıyı Türkçe biçimde (virgüllü) yazar: 0.95 → "0,95". */
export function sayiYaz(deger) {
  return String(deger).replace('.', ',');
}

/**
 * Girdiyi sıfır ya da daha büyük sayıya çevirir (ondalık ayracı virgül ya da nokta olabilir).
 * Geçersizse `null` döner.
 * @param {string} metin
 * @param {boolean} [tamSayi]
 * @returns {number | null}
 */
export function sayiCoz(metin, tamSayi = false) {
  const temiz = String(metin).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(temiz)) return null;
  const sayi = Number(temiz);
  if (!Number.isFinite(sayi)) return null;
  if (tamSayi && !Number.isInteger(sayi)) return null;
  return sayi;
}

/**
 * Sunucu hatasını kullanıcıya gösterilecek metne çevirir; ayrıntıdaki alan yolları eklenir.
 * @param {any} err
 * @returns {string}
 */
export function hataMetni(err) {
  const temel = err?.mesaj ?? err?.message ?? 'Kaydedilemedi.';
  const ayrinti = err?.ayrinti;
  if (Array.isArray(ayrinti)) {
    const parcalar = ayrinti
      .map((/** @type {any} */ a) => (typeof a === 'string' ? a : a?.message))
      .filter(Boolean);
    if (parcalar.length > 0) return `${temel}: ${parcalar.join(', ')}`;
  }
  return temel;
}

/** Yapışkan başlıklı tablolar için zebra satırları ve başlık görünümü (`Table sx`). */
export const ZEBRA = {
  '& tbody tr:nth-of-type(even) td': { bgcolor: 'action.hover' },
  '& thead th': { bgcolor: 'background.paper', fontWeight: 700 },
};
