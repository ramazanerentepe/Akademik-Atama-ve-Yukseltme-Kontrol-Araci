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

## Çalıştırma

Gereksinimler: Node.js 20.19 veya üzeri ve Docker Desktop (MySQL için).

```bash
npm install
cp .env.example .env        # değerleri doldurun: MYSQL_ROOT_PASSWORD (DATABASE_URL ile aynı parola), JWT_GIZLI, ADMIN_EPOSTA, ADMIN_SIFRE
npm run db:baslat           # MySQL 8 konteynerini başlatır, hazır olana kadar bekler
npm run db:uygula -w @akademik-puan/sunucu                  # hazır migration'ları uygular (tabloları oluşturur)
npm run db:seed -w @akademik-puan/sunucu                    # kural setini ve admin hesabını yükler
npm run sunucu              # API http://localhost:3001 adresinde açılır
```

`JWT_GIZLI` uzun ve rastgele bir değer olmalıdır (en az 32 karakter); `JWT_SURE` isteğe bağlıdır (varsayılan `8h`).

`db:seed` tüm kural seti tablolarını ve admin hesabını baştan yükler; yeniden çalıştırmak güvenlidir ama paneldeki değişiklikleri sıfırlar. `.env` dosyası commit edilmez.

Şema değiştirirken yeni migration üretmek için `npm run db:migrate -w @akademik-puan/sunucu -- --name <ad>` kullanılır (geliştirme).

Katsayılar (puanlar, Ek-1 çarpanları, tavanlar, koşul eşikleri) admin panelinden ya da doğrudan veritabanından değiştirilebilir; kod değişikliği gerekmez.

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
