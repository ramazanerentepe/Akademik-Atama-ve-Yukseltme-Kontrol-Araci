# Akademik Atama ve Yükseltme Ön Kontrol Aracı

Konya Teknik Üniversitesi'nin 1 Nisan 2027'de yürürlüğe girecek akademik atama ve yükseltme yönetmeliğindeki ölçütlere göre öğretim elemanının puanını hesaplayan ve **eksik koşulları gösteren** bir web sitesi.

Kullanıcı kadrosunu (doktor öğretim üyesi, doçent, profesör) ve temel alanını seçer, yayınlarını, projelerini ve diğer faaliyetlerini girer. Site her koşul için şu sonucu üretir:

```js
{ gerekli: 400, mevcut: 352, saglandi: false, eksik: 48 }
```

- **Kullanıcı verisi tarayıcıda kalır.** Giriş yoktur; girilen değerler sunucuya gönderilmez. Tarayıcıda saklanır, JSON olarak indirilip daha sonra yüklenebilir.
- **Hesaplama tarayıcıda yapılır.** Sunucu yalnızca kural setini (puanlar, Ek-1 çarpanları, tavanlar, koşul eşikleri) sunar. Hesaplama motoru (`frontend/js/hesaplama`) kod değişmeden hem tarayıcıda hem testlerde kullanılır.
- **Katsayılar veritabanındadır.** Yönetmelik değerleri MySQL'de tutulur ve admin panelinden değiştirilebilir (aşağıya bakın).

> Sonuç yalnızca girilen değerlere göre hesaplanır; **resmî değerlendirmenin yerini tutmaz**.

## Hızlı başlangıç

Gerekenler: Docker Desktop (Windows/macOS) ya da Docker Engine + Compose v2 (Linux).

```bash
cp .env.example .env
# Varsayılan değerler yerel kullanım için hazırdır; sunucuya kurmadan önce şifreleri değiştirin (ayrıntı: KURULUM.md)
docker compose up -d --build
docker compose ps
```

İlk açılış birkaç dakika sürebilir (imajlar derlenir, MySQL kurulur, kural seti yüklenir). Dört servis de `healthy` olunca site hazırdır.

## Site nasıl kullanılır

1. **Kadro ve alan:** kadronuzu (doktor öğretim üyesi, doçent, profesör) ve temel alanınızı seçin.
2. **Tarih ve beyanlar:** başvuru tarihini ve istenen beyanları girin.
3. **Faaliyetler:** yayın, proje ve diğer faaliyetlerinizi ekleyin.
4. **Sonuç:** her koşul için gerekli, mevcut ve eksik puanı görün.

- Girdiğiniz veriler yalnızca tarayıcınızda kalır, sunucuya gönderilmez. **JSON indir** ile kaydedip **JSON yükle** ile geri alabilirsiniz.
- **Verileri temizle** tarayıcıdaki kaydı siler.
- **Hesaplamaya başla** yeni bir hesap açar; tarayıcıda eski bir kayıt varsa silmeden önce onay ister.

## Adresler

| Ne | Adres |
|---|---|
| Site | <https://localhost:8443> |
| HTTP (HTTPS'e yönlendirir) | <http://localhost:8080> |
| Admin paneli | <https://localhost:8443/admin/> |
| MySQL (yalnızca bu bilgisayardan) | `127.0.0.1:3307` |

Sertifika kendinden imzalıdır; tarayıcı bir kez uyarı verir. Kendi sertifikanızı kullanma, port ve alan adı ayarları için [KURULUM.md](KURULUM.md).

## Klasör yapısı

```
docker-compose.yml     dört servis: mysql, redis, uygulama, apache
.env.example           ortam değişkenleri şablonu (.env olarak kopyalanır)
apache/                Apache imajı, yapılandırma (HTTPS, başlıklar, /api vekili) ve baslat.sh
db/init/               01_sema.sql (şema), 02_kural_seti.sql (yönetmelik değerleri); yalnızca ilk açılışta yüklenir
frontend/              Apache'nin sunduğu statik site (düz HTML, CSS, ES modülleri; derleme yok)
  js/hesaplama/        puanlama, tavan ve koşul motoru (saf JavaScript)
  admin/               admin paneli sayfaları
uygulama/              Node.js (Express + mysql2 + redis) API: kural seti ve admin uçları
  src/                 routes, controllers, services, repositories, middleware
  test/                API testleri
test/                  kök testleri (vitest): hesaplama/ ve frontend/ (jsdom)
```

## Mimari

```
tarayıcı --HTTPS--> apache --statik--> frontend/
                      |
                      +-- /api/* --> uygulama (Node, iç ağ) --> mysql   (kalıcı veri)
                                          |
                                          +-----------------> redis   (önbellek + sayaçlar)
```

- **apache** TLS'i sonlandırır, güvenlik başlıklarını (CSP, HSTS vb.) ekler, statik siteyi sunar ve `/api/` isteklerini uygulamaya iletir. Dışarıya açılan tek web servisidir.
- **uygulama** port yayımlamaz; yalnızca compose iç ağından erişilir. Yetkisiz kullanıcıyla çalışır.
- **mysql** kural setini ve admin hesaplarını tutar. Yalnızca `127.0.0.1` üzerinden dışarı açılır.
- **redis** yalnızca önbellek ve sayaç deposudur (kural seti önbelleği, deneme sınırı sayaçları, admin oturum doğrulama önbelleği); kalıcı veri tutmaz, şifrelidir ve host'a port yayımlamaz. Kesintide site çalışmaya devam eder (ayrıntı: [KURULUM.md](KURULUM.md#redis)).
- Kullanıcının girdiği faaliyetler hiçbir serviste saklanmaz.

## Test verileri

[ornekler/](ornekler/) klasöründe kurgusal örnek hesap dosyaları vardır: ana sayfada **Kayıtlı hesabı yükle (JSON)** ile bir dosya seçince hesap hazır gelir (hangi dosya neyi gösterir: [ornekler/README.md](ornekler/README.md)). Yönetici varsayılan girişi `.env.example` değerleridir: `yonetici@ornek.com` / `Akademik2027Yonetici` (kendi `.env` dosyanızı değiştirdiyseniz onu kullanın).

## Testler

Gerekenler: Node.js 20.19 veya üzeri (uygulama testleri için Node 24).

```bash
npm ci && npm --prefix uygulama ci && npm test
```

`npm test` önce kök testlerini (hesaplama motoru ve arayüz, vitest), ardından `uygulama` testlerini çalıştırır. Yalnızca kök testleri için `npm run test:kok`.

## Katsayıları değiştirme

Puanlar, yazar çarpanları, tavanlar ve koşul eşikleri admin panelinden (`/admin/`) değiştirilir; değişiklik anında `/api/kural-seti` çıktısına ve dolayısıyla sitenin hesaplamasına yansır, kod değişmez. Admin hesabı ilk açılışta `.env` içindeki `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile oluşturulur. Ayrıntılar için [KURULUM.md](KURULUM.md).

Yönetmelik değerlerinin ilk hali `db/init/02_kural_seti.sql` dosyasındadır; veritabanı sıfırlanırsa panelde yapılan değişiklikler kaybolur ve bu dosyadaki değerler yeniden yüklenir.

## Sorumluluk notu

Bu araç bir ön kontrol aracıdır. Sonuçlar girilen verilere ve veritabanındaki katsayılara bağlıdır; **resmî değerlendirmenin yerini tutmaz**. Başvuru öncesinde yönetmeliğin güncel metni ve ilgili birim esas alınmalıdır.
