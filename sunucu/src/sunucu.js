// @ts-check
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { prismaDepo } from './depo/prismaDepo.js';
import { ayarlariOku } from './ayarlar.js';
import { uygulamaOlustur } from './uygulama.js';
import { disPortCoz, yonlendiriciOlustur } from './yonlendirme.js';

// .env kök dizindedir (docker-compose ve sonraki Prisma betikleri de aynı dosyayı kullanır);
// npm workspace içinden çalışırken cwd sunucu/ olduğundan yol açıkça verilir.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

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

const app = uygulamaOlustur({
  depo: prismaDepo(new PrismaClient()),
  ayarlar,
  statikKlasor: ayarlar.statikKlasor,
});

/** @type {import('node:http').Server[]} */
const sunucular = [];

if (ayarlar.https) {
  let sertifika;
  let anahtar;
  try {
    if (!ayarlar.tlsSertifika || !ayarlar.tlsAnahtar) {
      throw new Error('HTTPS açık ama TLS_SERTIFIKA ve TLS_ANAHTAR verilmedi');
    }
    sertifika = readFileSync(ayarlar.tlsSertifika);
    anahtar = readFileSync(ayarlar.tlsAnahtar);
  } catch (hata) {
    const ayrinti = hata instanceof Error ? hata.message : String(hata);
    cik(`TLS sertifikası ya da anahtarı okunamadı (${ayrinti})`);
  }

  /** @type {import('node:http').RequestListener} */
  let yonlendirici;
  try {
    yonlendirici = yonlendiriciOlustur({
      httpsPort: ayarlar.httpsPort,
      disPort: disPortCoz(process.env.HTTPS_DIS_PORT, ayarlar.httpsPort),
      alanAdi: process.env.SUNUCU_ALAN_ADI || null,
    });
  } catch (hata) {
    cik(hata instanceof Error ? hata.message : String(hata));
  }

  let httpsSunucu;
  try {
    httpsSunucu = https.createServer({ cert: sertifika, key: anahtar, minVersion: 'TLSv1.2' }, app);
  } catch (hata) {
    cik(`TLS sertifikası ya da anahtarı geçersiz (${hata instanceof Error ? hata.message : hata})`);
  }
  const httpSunucu = http.createServer(yonlendirici);
  sunucular.push(httpsSunucu, httpSunucu);
  httpsSunucu.listen(ayarlar.httpsPort, () => console.log(`Sunucu HTTPS ${ayarlar.httpsPort} portunda çalışıyor`));
  httpSunucu.listen(ayarlar.httpPort, () =>
    console.log(`HTTP ${ayarlar.httpPort} portu HTTPS'e yönlendiriyor (sağlık denetimi: /api/saglik)`),
  );
} else {
  sunucular.push(
    app.listen(ayarlar.port, () => {
      console.log(`Sunucu ${ayarlar.port} portunda çalışıyor`);
    }),
  );
}

let kapaniyor = false;
/** @param {string} sinyal */
function kapat(sinyal) {
  if (kapaniyor) return;
  kapaniyor = true;
  console.log(`${sinyal} alındı, sunucu kapatılıyor...`);
  // Açık bağlantılar (keep-alive) kapanmayı geciktirmesin.
  const zamanAsimi = setTimeout(() => process.exit(0), 5000);
  zamanAsimi.unref();
  let kalan = sunucular.length;
  for (const s of sunucular) {
    s.close(() => {
      if (--kalan === 0) {
        console.log('Sunucu kapatıldı.');
        process.exit(0);
      }
    });
    s.closeIdleConnections();
  }
}
process.on('SIGTERM', () => kapat('SIGTERM'));
process.on('SIGINT', () => kapat('SIGINT'));
