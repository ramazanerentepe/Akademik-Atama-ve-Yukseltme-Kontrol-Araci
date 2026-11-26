/**
 * 'YYYY-MM-DD' metnini parçalarından 'GG.AA.YYYY' yapar (Date kullanılmaz, saat dilimi kayması olmaz).
 * İçinde 'T' olan ISO tarih-saat metni anı belirtir; yerel saate çevrilip yerel tarihi yazılır.
 * Tanınmayan ya da boş girdi '' döner.
 * @param {string|null|undefined} metin
 * @returns {string}
 */
export function tarihYaz(metin) {
  if (typeof metin === 'string' && metin.includes('T')) {
    const an = new Date(metin);
    if (Number.isNaN(an.getTime())) return '';
    const iki = (n) => String(n).padStart(2, '0');
    return `${iki(an.getDate())}.${iki(an.getMonth() + 1)}.${an.getFullYear()}`;
  }
  const eslesme = /^(\d{4})-(\d{2})-(\d{2})/.exec(metin ?? '');
  return eslesme ? `${eslesme[3]}.${eslesme[2]}.${eslesme[1]}` : '';
}

/** Bugünün yerel tarihi 'YYYY-MM-DD' olarak. */
export function bugunMetni() {
  const t = new Date();
  const iki = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
}
