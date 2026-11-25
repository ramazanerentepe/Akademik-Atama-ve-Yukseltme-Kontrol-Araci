// @ts-check
import 'dotenv/config';
import { ayarlariOku } from './ayarlar.js';
import { uygulamaOlustur } from './uygulama.js';

const ayarlar = ayarlariOku();
// Veritabanı deposu sonraki görevde bağlanır.
const app = uygulamaOlustur({ depo: {}, ayarlar });

app.listen(ayarlar.port, () => {
  console.log(`Sunucu ${ayarlar.port} portunda çalışıyor`);
});
