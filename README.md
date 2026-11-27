# Akademik Atama ve Yükseltme Ön Kontrol Aracı

Konya Teknik Üniversitesi'nin 1 Nisan 2027'de yürürlüğe girecek akademik atama ve yükseltme ölçütlerine göre öğretim elemanının puanını hesaplayan ve **eksik koşulları gösteren** basit bir web sitesi.

Kullanıcı kadrosunu (doktor öğretim üyesi, doçent, profesör) ve temel alanını seçer, yayınlarını, projelerini ve diğer faaliyetlerini girer. Site her koşul için şu sonucu üretir:

```js
{ gerekli: 400, mevcut: 352, saglandi: false, eksik: 48 }
```

- **Katsayılar veritabanından gelir.** Puanlar, Ek-1 çarpanları, tavanlar ve koşul eşikleri MySQL'de tutulur. Admin panelinden ya da doğrudan veritabanından değiştirildiğinde site yeni değerlerle hesaplar, kod değişmez.
- **Kullanıcı verisi tarayıcıda kalır.** Giriş yoktur; girilen değerler sunucuya gönderilmez, yalnızca tarayıcıda saklanır ve JSON olarak indirilip yüklenebilir.
- Sonuç yalnızca girilen değerlere göre hesaplanır, resmî değerlendirmenin yerini tutmaz.

## Katmanlar

| Klasör | Teknoloji | Görev |
|---|---|---|
| `paketler/hesaplama` | Saf JavaScript | Puanlama, tavanlar ve koşul kontrolü. Veritabanından ve arayüzden bağımsızdır. |
| `sunucu` | Node.js, Express, Prisma | Katsayıları MySQL'den okuyup sunar, admin panelini besler. Hesap yapmaz. |
| `istemci` | React, Vite | Faaliyet girişi, sonuç raporu ve admin paneli. Hesabı tarayıcıda yapar. |

## Kullanım

Gereksinimler: Node.js 20.19 veya üzeri ve Docker Desktop (MySQL için; çalışır durumda olmalı).

### İlk kurulum

```bash
npm install
cp .env.example .env        # değerleri doldurun: MYSQL_ROOT_PASSWORD (DATABASE_URL ile aynı parola), JWT_GIZLI, ADMIN_EPOSTA, ADMIN_SIFRE
npm run db:baslat           # MySQL 8 konteynerini başlatır, hazır olana kadar bekler
npm run db:uygula -w @akademik-puan/sunucu    # migration'ları uygular (tabloları oluşturur)
npm run db:seed -w @akademik-puan/sunucu      # kural setini ve admin hesabını yükler
```

`JWT_GIZLI` uzun ve rastgele olmalıdır (en az 32 karakter); `JWT_SURE` isteğe bağlıdır (varsayılan `8h`). `SUNUCU_PORT` API'nin portudur (varsayılan `3001`); arayüzün geliştirme proxy'si de aynı değişkeni kök `.env` dosyasından okur, portu değiştirirseniz ikisi birlikte güncellenir. Genel `PORT` değişkeni kullanılmaz. `.env` dosyası commit edilmez.

### Her gün

```bash
npm run dev
```

Komut MySQL'i başlatır, ardından API'yi (varsayılan `http://localhost:3001`) ve arayüzü birlikte açar. Tarayıcıda **http://localhost:5173** adresini açın. Durdurmak için `Ctrl+C`.

### Site nasıl kullanılır

1. **Kadro ve alan:** kadroyu (doktor öğretim üyesi, doktor öğretim üyesi yeniden atama, doçent, profesör) ve temel alanı seçin.
2. **Tarihler ve beyanlar:** doktora tarihini girin; profesör için doçentlik tarihi, yeniden atama için son atama tarihi de zorunludur. Kadroya göre istenen beyanları (dil puanı, post-doktora süresi vb.) doldurun. Tarih sınırlı koşullar bu tarihlere bakar; girilmezse o koşullarda faaliyet sayılmaz ve rapor bunu söyler.
3. **Faaliyetler:** yayın, proje ve diğer faaliyetlerinizi girin. Tarihi olmayan faaliyet tarih sınırlı koşullarda sayılmaz.
4. **Sonuç:** her koşul için gerekli, mevcut ve eksik puanı görün; raporu yazdırabilirsiniz.

Girdiğiniz veriler yalnızca tarayıcınızda saklanır, sunucuya gönderilmez. Sağ üstteki **Hesap** menüsünden **JSON indir** ile kaydedip **JSON yükle** ile geri alabilirsiniz; **Verileri temizle** kayıtlı verileri siler (önce JSON indirin). Kayıt farklı bir kural seti sürümüyle oluşturulmuşsa site bunu uyarıyla bildirir.

Açık duran kullanıcı sekmeleri admin panelindeki değişiklikleri sayfa yenilenince alır; yenilenmezse sekmeye geri dönüldüğünde, yüklü kural seti 5 dakikadan eskiyse yeniden çekilir.

### Admin paneli

**http://localhost:5173/admin** adresinde `.env` içindeki `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile giriş yapılır. Panelden puanlar, Ek-1 çarpanları, tavanlar ve koşul eşikleri düzenlenir. Değişiklikler kaydedildiği anda sitede geçerli olur; kod değişikliği gerekmez. `db:seed` yeniden çalıştırılırsa panelde yapılan değişiklikler sıfırlanır.

Şema değiştirirken yeni migration üretmek için `npm run db:migrate -w @akademik-puan/sunucu -- --name <ad>` kullanılır.

> Sonuçlar yalnızca girilen değerlere göre hesaplanır; resmî değerlendirmenin yerini tutmaz.

## Docker ile çalıştırma

MySQL, API ve derlenmiş arayüz tek bir konteynerde çalışır. Yalnızca 8080 portu yayımlanır.

```bash
docker build -t akademik-puan .
docker run -d --name akademik-puan -p 8080:8080 \
  -e ADMIN_EPOSTA=admin@ornek.com \
  -e ADMIN_SIFRE=guclu-bir-sifre \
  -e JWT_GIZLI=en-az-32-karakterlik-rastgele-metin \
  -v akademik-puan-veri:/var/lib/mysql \
  akademik-puan
```

- Site **http://localhost:8080**, admin paneli **http://localhost:8080/admin** adresindedir.
- `ADMIN_EPOSTA`, `ADMIN_SIFRE` ve `JWT_GIZLI` zorunludur; eksikse konteyner Türkçe bir hata verip kapanır. İsteğe bağlı: `MYSQL_ROOT_PASSWORD` (verilmezse üretilir ve volume içinde saklanır), `JWT_SURE`.
- Veriler `/var/lib/mysql` volume'ündedir. İlk açılışta migration ve seed uygulanır; sonraki açılışlarda seed atlanır, admin düzenlemeleri korunur.
- Her açılışta `ADMIN_EPOSTA` / `ADMIN_SIFRE` ile admin hesabı oluşturulur ya da güncellenir (e-postaya göre; parola değişir, başka veriye dokunulmaz). Parolayı değiştirmek için konteyneri yeni `ADMIN_SIFRE` ile yeniden oluşturmanız yeterlidir. `ADMIN_EPOSTA` değişirse eski hesap silinmez, yeni hesap eklenir.
- Seed'i baştan yüklemek için konteyneri durdurup kaldırın ve volume'ü silin: `docker rm -f akademik-puan && docker volume rm akademik-puan-veri`.
- Konteyneri `docker stop -t 30 akademik-puan` ile durdurun; MySQL'in temiz kapanması için süre tanır.
- İlk açılış (MySQL ilklendirmesi) yavaş bir diskte birkaç dakika sürebilir (en fazla 5 dakika beklenir); durumu `docker ps` (healthy) veya `docker logs akademik-puan` ile izleyin.

## Geliştirme

Gereksinim: Node.js 20.19 veya üzeri.

```bash
npm install
npm test
```

Örnek bir doçentlik hesabını çalıştırmak için:

```bash
npm run ornek -w @akademik-puan/hesaplama
```
