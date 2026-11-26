/**
 * 'YYYY-MM-DD' (ya da 'YYYY-MM-DDTss:dd…') metnini parçalarından 'GG.AA.YYYY' yapar.
 * Date nesnesi kullanılmaz; saat dilimi kayması olmaz. Tanınmayan ya da boş girdi '' döner.
 * @param {string|null|undefined} metin
 * @returns {string}
 */
export function tarihYaz(metin) {
  const eslesme = /^(\d{4})-(\d{2})-(\d{2})/.exec(metin ?? '');
  return eslesme ? `${eslesme[3]}.${eslesme[2]}.${eslesme[1]}` : '';
}

/** Bugünün yerel tarihi 'YYYY-MM-DD' olarak. */
export function bugunMetni() {
  const t = new Date();
  const iki = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
}
