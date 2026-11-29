// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * Yakalanmamış hata ve reddedilmiş söz için süreç düzeyinde işleyici kurar: hatayı loglar
 * (yalnızca ad, kod ve ileti; yığın ya da bağlantı bilgisi yazılmaz), kapatmayı dener ve 1 koduyla çıkar.
 * @param {{
 *   proc?: { on: (olay: string, fn: (...a: any[]) => void) => any, exit: (kod: number) => any },
 *   kapat: () => Promise<void>,
 *   log?: (m: string) => void,
 *   zamanAsimiMs?: number,
 * }} secenekler
 */
export function olumculHataIsleyicileriKur({ proc = process, kapat, log = console.error, zamanAsimiMs = 5000 }) {
  let calisiyor = false;
  /** @param {string} tur @param {any} hata */
  async function isle(tur, hata) {
    if (calisiyor) return;
    calisiyor = true;
    const kod = hata?.code ? ` [${hata.code}]` : '';
    const ileti = hata instanceof Error ? `${hata.name}: ${hata.message}` : String(hata);
    log(`HATA: ${tur}${kod} - ${ileti}`);
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let sayac;
    const zamanAsimi = new Promise((coz) => {
      sayac = setTimeout(coz, zamanAsimiMs);
    });
    try {
      await Promise.race([Promise.resolve().then(kapat).catch(() => {}), zamanAsimi]);
    } finally {
      clearTimeout(sayac);
      proc.exit(1);
    }
  }
  proc.on('unhandledRejection', (/** @type {any} */ neden) => isle('Yakalanmamış söz reddi', neden));
  proc.on('uncaughtException', (/** @type {any} */ hata) => isle('Yakalanmamış hata', hata));
}
