// @ts-check
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { prismaDepo } from './depo/prismaDepo.js';
import { ayarlariOku } from './ayarlar.js';
import { uygulamaOlustur } from './uygulama.js';

// .env kök dizindedir (docker-compose ve sonraki Prisma betikleri de aynı dosyayı kullanır);
// npm workspace içinden çalışırken cwd sunucu/ olduğundan yol açıkça verilir.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const ayarlar = ayarlariOku();
const app = uygulamaOlustur({
  depo: prismaDepo(new PrismaClient()),
  ayarlar,
  statikKlasor: ayarlar.statikKlasor,
});

app.listen(ayarlar.port, () => {
  console.log(`Sunucu ${ayarlar.port} portunda çalışıyor`);
});
