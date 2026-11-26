import { seedDepo } from '../../../sunucu/test/yardimcilar/seedDepo.js';
import { kuralSetiJsonu } from '../../../sunucu/src/servisler/kuralSetiDonusturucu.js';

/** Sunucunun yaptığı gibi gerçek seed verisinden kural seti JSON'u. */
export const kuralSeti = kuralSetiJsonu(await seedDepo().kuralSetiSatirlari());

/** @param {string} kod */
export const turBul = (kod) => {
  const tur = kuralSeti.faaliyetTurleri.find((/** @type {any} */ t) => t.kod === kod);
  if (!tur) throw new Error(`Seed verisinde tür yok: ${kod}`);
  return tur;
};
