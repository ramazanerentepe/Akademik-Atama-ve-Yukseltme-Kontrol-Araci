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

`JWT_GIZLI` uzun ve rastgele olmalıdır (en az 32 karakter); `JWT_SURE` isteğe bağlıdır (varsayılan `8h`). `.env` dosyası commit edilmez.

### Her gün

```bash
npm run dev
```

Komut MySQL'i başlatır, ardından API'yi (`http://localhost:3001`) ve arayüzü birlikte açar. Tarayıcıda **http://localhost:5173** adresini açın. Durdurmak için `Ctrl+C`.

### Site nasıl kullanılır

1. Kadroyu seçin (doktor öğretim üyesi, doçent, profesör).
2. Temel alanı seçin.
3. Yayın, proje ve diğer faaliyetlerinizi girin.
4. Sonuç raporunda her koşul için gerekli, mevcut ve eksik puanı görün; raporu yazdırabilirsiniz.

Girdiğiniz veriler yalnızca tarayıcınızda saklanır, sunucuya gönderilmez. **JSON indir** ile kaydedip **JSON yükle** ile geri alabilirsiniz.

### Admin paneli

**http://localhost:5173/admin** adresinde `.env` içindeki `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile giriş yapılır. Panelden puanlar, Ek-1 çarpanları, tavanlar ve koşul eşikleri düzenlenir. Değişiklikler kaydedildiği anda sitede geçerli olur; kod değişikliği gerekmez. `db:seed` yeniden çalıştırılırsa panelde yapılan değişiklikler sıfırlanır.

Şema değiştirirken yeni migration üretmek için `npm run db:migrate -w @akademik-puan/sunucu -- --name <ad>` kullanılır.

> Sonuçlar yalnızca girilen değerlere göre hesaplanır; resmî değerlendirmenin yerini tutmaz.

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
