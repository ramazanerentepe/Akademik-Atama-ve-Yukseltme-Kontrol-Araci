// @ts-check
import { ayarlariOku } from './config/ayarlar.js';
import { havuzOlustur, veritabaniHazirBekle } from './config/db.js';
import { depolariOlustur } from './repositories/index.js';
import { adminBaslat } from './services/adminBaslatmaService.js';
import { uygulamaOlustur } from './app.js';

/**
 * @param {string} mesaj
 * @returns {never}
 */
function cik(mesaj) {
  console.error(`HATA: ${mesaj}`);
  process.exit(1);
}

/** @type {ReturnType<typeof ayarlariOku>} */
let ayarlar;
try {
  ayarlar = ayarlariOku();
} catch (hata) {
  cik(hata instanceof Error ? hata.message : String(hata));
}

const havuz = havuzOlustur(ayarlar.db);
const depolar = depolariOlustur(havuz);

try {
  await veritabaniHazirBekle(havuz);
  console.log('Veritabanı bağlantısı kuruldu');
  const sonuc = await adminBaslat(depolar, ayarlar.admin);
  console.log(`Admin hesabı: ${sonuc}.`);
} catch (hata) {
  cik(`Açılış başarısız (${hata instanceof Error ? hata.message : hata})`);
}

const app = uygulamaOlustur({ depolar, ayarlar });
const sunucu = app.listen(ayarlar.port, () => {
  console.log(`Uygulama ${ayarlar.port} portunda çalışıyor`);
});

let kapaniyor = false;
/** @param {string} sinyal */
async function kapat(sinyal) {
  if (kapaniyor) return;
  kapaniyor = true;
  console.log(`${sinyal} alındı, uygulama kapatılıyor...`);
  // Açık bağlantılar (keep-alive) kapanmayı geciktirmesin.
  const zamanAsimi = setTimeout(() => process.exit(0), 5000);
  zamanAsimi.unref();
  await new Promise((coz) => {
    sunucu.close(coz);
    sunucu.closeIdleConnections();
  });
  try {
    await havuz.end();
  } catch {
    // Kapanışta havuz hatası önemsizdir.
  }
  console.log('Uygulama kapatıldı.');
  process.exit(0);
}
process.on('SIGTERM', () => kapat('SIGTERM'));
process.on('SIGINT', () => kapat('SIGINT'));
