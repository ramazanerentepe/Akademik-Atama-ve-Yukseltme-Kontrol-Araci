// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { adminSifresiniSil, ayarlariOku, redisSifresiniSil } from './config/ayarlar.js';
import { havuzOlustur, veritabaniHazirBekle } from './config/db.js';
import { redisHazirBekle, redisIstemcisiOlustur, redisKapat } from './config/redis.js';
import { depolariOlustur } from './repositories/index.js';
import { adminOnbellekliRepository } from './repositories/adminOnbellekliRepository.js';
import { adminOturumOnbellegiRepository } from './repositories/adminOturumOnbellegiRepository.js';
import { adminBaslat } from './services/adminBaslatmaService.js';
import { uygulamaOlustur } from './app.js';
import { olumculHataIsleyicileriKur } from './utils/olumcul.js';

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
const redis = redisIstemcisiOlustur(ayarlar.redis);
// Yeniden bağlanmak için istemci şifreyi kendi tutar; ortamda ve ayarlarda kalmasın.
redisSifresiniSil(ayarlar);

/** @type {import('node:http').Server | undefined} */
let sunucu;
// Beklenmeyen hata: logla, sunucu ve havuzu en çok 5 sn içinde kapat, 1 koduyla çık.
olumculHataIsleyicileriKur({
  kapat: async () => {
    if (sunucu) {
      const s = sunucu;
      await new Promise((coz) => {
        s.close(coz);
        s.closeAllConnections();
      });
    }
    await havuz.end();
    await redisKapat(redis);
  },
});

try {
  await veritabaniHazirBekle(havuz);
  console.log('Veritabanı bağlantısı kuruldu');
  await redisHazirBekle(redis);
  // ADMIN_SIFRE_SIFIRLA ile şifre sıfırlanınca eski oturum önbelleği de silinsin.
  const sonuc = await adminBaslat(
    { ...depolar, admin: adminOnbellekliRepository(depolar.admin, adminOturumOnbellegiRepository(redis)) },
    ayarlar.admin,
  );
  console.log(`Admin hesabı: ${sonuc}.`);
  // Şifre artık gerekmez; ortamda ve bellekteki ayarlarda kalmasın.
  adminSifresiniSil(ayarlar);
} catch (hata) {
  cik(`Açılış başarısız (${hata instanceof Error ? hata.message : hata})`);
}

const app = uygulamaOlustur({ depolar, ayarlar, redis });
sunucu = app.listen(ayarlar.port, () => {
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
    /** @type {import('node:http').Server} */ (sunucu).close(coz);
    /** @type {import('node:http').Server} */ (sunucu).closeIdleConnections();
  });
  try {
    await havuz.end();
  } catch {
    // Kapanışta havuz hatası önemsizdir.
  }
  await redisKapat(redis);
  console.log('Uygulama kapatıldı.');
  process.exit(0);
}
process.on('SIGTERM', () => kapat('SIGTERM'));
process.on('SIGINT', () => kapat('SIGINT'));
