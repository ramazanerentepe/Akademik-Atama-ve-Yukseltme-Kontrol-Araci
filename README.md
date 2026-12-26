# Akademik Atama ve Yükseltme Ön Kontrol Aracı

Konya Teknik Üniversitesi (KTÜN) **Akademik Atama ve Yükseltme Ölçütleri**ne (yürürlük: 01.04.2027) göre öğretim elemanının puanını hesaplayan ve **eksik koşulları gösteren** bir web uygulaması.

Kullanıcı kadrosunu (Dr. Öğretim Üyesi, Doçent, Profesör) ve temel alanını seçer; yayınlarını, projelerini ve diğer faaliyetlerini girer. Uygulama her faaliyeti yönetmelik tablolarına göre puanlar, tavanları uygular ve kadroya özgü her koşul için şu sonucu üretir:

```js
{ gerekli: 400, mevcut: 352, saglandi: false, eksik: 48 }
```

- **Hesaplama tarayıcıda yapılır.** Sunucu yalnızca kural setini (puanlar, Ek-1 yazar çarpanları, tavanlar, koşul eşikleri, başlıca eser seçenekleri) sunar. Hesaplama motoru (`frontend/js/hesaplama`) aynı kodla hem tarayıcıda hem testlerde hem de sunucudaki kural seti doğrulamasında kullanılır.
- **Kullanıcı verisi cihazdan çıkmaz.** Giriş gerekmez; girilen faaliyetler sunucuya gönderilmez. Veri tarayıcının yerel deposunda tutulur, JSON olarak indirilip sonra yeniden yüklenebilir.
- **Katsayılar veritabanındadır.** Yönetmelik değerleri MySQL'de tutulur ve yönetim panelinden kod değiştirmeden güncellenir.

> Sonuçlar yalnızca girilen bilgilere göre hesaplanır; **resmî değerlendirmenin yerini tutmaz**.

## Özellikler

**Hesaplama arayüzü**

- Dört adımlı sihirbaz: kadro ve alan → tarihler ve beyanlar → faaliyetler → sonuç.
- Canlı özet: faaliyet eklendikçe toplam puan ve koşulların durumu anında güncellenir.
- Faaliyet seçici (arama ile), türe göre değişen form alanları ve kaydetmeden önce puan önizlemesi.
- Biri yeterli olan beyanlarda (Madde 7, 13f, 14e) tek seçim; süre gibi ek alanlar yalnızca seçeneği seçilince açılır.
- Adet koşullarında (11b, 12b, 13b, 14b) hangi eserin kullanılacağını aday seçer; seçim yoksa en yüksek puanlısı kullanılır.
- Tez savunma jürisi ve TİK üyeliklerinde (H-2, H-3) tarih ile öğretim üyelerinin adları istenir: yüksek lisans 3, doktora 5, TİK 3.
- Koşul kartları: her koşul için gerekli / mevcut / eksik değer, ilerleme çubuğu, sayılan faaliyetler ve eksik tarih ipuçları; alt koşullu (birinden biri, ikameli) maddeler iç içe gösterilir.
- Sonuç raporu: kategori dökümü, tavana takılan ve hesaba katılmayan faaliyetler, yazdırma / PDF için ayrı baskı stili (yazar atfı baskıda korunur).
- JSON indir / yükle; kural seti sürümü değiştiyse eski kayıtta uyarı, kural setinde artık olmayan kodlar için bilgi.
- Eksik ilerleme: eksiği olan adımdan ilk kez ilerlenirken sonucun olumsuz olacağı söylenip onay istenir. Devam edilirse geçilen adımların eksikleri ekranın üstündeki uyarıda, yeri ve nedeniyle listelenir; Sonuç adımında hepsi toplu görünür. Yalnızca kadro ve temel alan zorunludur.
- Tarih sınırları: 01.01.1970 öncesi ve gelecek tarihler seçilemez; doçentlik, son atama, tez jürisi ve tez danışmanlığı doktoradan, proje bitişi başlangıçtan önce olamaz.
- Başvuru profilleri: her başvuru ayrı tutulur, ad verilebilir ve aralarında geçilebilir; hepsi yalnızca tarayıcıda durur.
- Madde 7 ayrıntıları: post-doktorada süre (en az 6 ay), üniversite türü ve adı; Ar-Ge projesinde kaynak, ekip, tarihler ve rol (yalnız yürütücü / araştırmacı sayılır). Sanayi işbirliğinde kuruluş adı, yayın adı ve yayın tarihi sorulur; diğer beyanlarda açıklama zorunludur.
- Tezden üretilen faaliyetler (Madde 9d, 10d) faaliyet formundaki "Kendi lisansüstü tezimden" bilgisiyle sayılır.
- Başlıca eserlerde doçentlik tarihine göre analiz (Madde 13a, 14a).
- Yabancı dil sınavı (Madde 2.6): KPDS, ÜDS, YDS, e-YDS, YÖKDİL ya da eşdeğer kabul edilen 15 sınavdan biri seçilir. Puan ÖSYM Eşdeğerlikler Dokümanı'na (11.03.2025) göre çevrilir ve kaç puan sayıldığı ekranda yazar; sonuç sınav tarihinden itibaren 5 yıl geçerlidir, süresi dolan puan sayılmaz.
- Beyana dayalı kurallar:
  - aynı eserin farklı faaliyetlerde ikinci kez girilmesi (eser kimliği beyanı) tek sayılır,
  - bir esere aynı yayından gelen atıflar (atıf yapan yayın beyanı) tek atıf sayılır,
  - aynı toplantıda sunulan bildirilerden türüne bakılmaksızın en çok ikisi değerlendirilir; fazlası adet koşullarında da sayılmaz,
  - başlıca eser seçenekleri: tescilli tek isimli patent ya da en az iki patent, ilk sırada yazarlık, 3 adet A-3b / D-1, C-2 (BKCI / Scopus) dizin beyanı.

**Yönetim paneli** (`/admin/`)

- Katsayılar: puan seçenekleri ve faaliyet türleri, Ek-1 yazar çarpanları, tavanlar, koşul eşikleri. Değişiklik anında kural setine ve dolayısıyla hesaplamaya yansır.
- Adminler: yeni yönetici ekleme, pasifleştirme / etkinleştirme.
- Hesabım: şifre değiştirme (değişince eski oturumlar düşer).

**Güvenlik**

- HTTPS (TLS 1.2 / 1.3), HTTP'den HTTPS'e yönlendirme, HSTS; kendinden imzalı ya da kendi sertifikanız.
- Katı içerik güvenliği politikası (CSP: yalnızca `'self'`, satır içi betik / stil yok) ve diğer güvenlik başlıkları.
- Deneme sınırları: giriş, şifre değiştirme ve yönetim yazmaları için; sayaçlar Redis'te, Redis kesintisinde bu uçlar kapalı kalır.
- Oturum sürümü: şifre değişimi ya da pasifleştirme sonrası eski belirteçler hemen geçersiz olur.
- Uygulama ve veritabanı yetkisiz kullanıcılarla çalışır; uygulama ve Redis dışarıya port açmaz.

## Mimari

```mermaid
flowchart LR
  T["Tarayıcı<br/>(hesaplama motoru,<br/>yerel kayıt)"] -- "HTTPS :8443" --> A["apache<br/>TLS, güvenlik başlıkları,<br/>statik site (frontend/)"]
  A -- "/api/* (iç ağ, :8000)" --> U["uygulama<br/>Node.js + Express"]
  U -- "kural seti, adminler" --> M[("mysql 8.4")]
  U -- "önbellek, deneme sayaçları" --> R[("redis 7.4")]
```

Metin hâli:

```
tarayıcı --HTTPS--> apache --statik--> frontend/ (HTML, CSS, ES modülleri)
                      |
                      +-- /api/* --> uygulama (Express, iç ağ) --> mysql  (kalıcı veri)
                                          |
                                          +-------------------> redis  (önbellek + sayaçlar)
```

- **apache** TLS'i sonlandırır, güvenlik başlıklarını ekler, statik siteyi sunar ve `/api/` isteklerini uygulamaya iletir. Dışarıya açılan tek servistir.
- **uygulama** kural setini sunar (`GET /api/kural-seti`) ve yönetim uçlarını barındırır; port yayımlamaz.
- **mysql** kural setini ve admin hesaplarını tutar; yalnızca `127.0.0.1` üzerinden yerel araçlara açılır.
- **redis** kalıcı veri tutmaz: kural seti önbelleği, deneme sınırı sayaçları ve admin oturum doğrulama önbelleği. Şifrelidir ve port yayımlamaz.
- Kullanıcının girdiği faaliyetler hiçbir serviste saklanmaz.

## Klasör yapısı

```
docker-compose.yml        dört servis: mysql, redis, uygulama, apache
.env.example              ortam değişkenleri şablonu (.env olarak kopyalanır)
apache/                   Apache imajı, yapılandırma (HTTPS, başlıklar, /api vekili), baslat.sh
db/
  init/                   01_sema.sql (şema), 02_kural_seti.sql (yönetmelik değerleri); yalnızca ilk açılışta
  guncellemeler/          mevcut kurulumlar için kural seti güncelleme betikleri (tarih sırasıyla)
frontend/                 Apache'nin sunduğu statik site (düz HTML, CSS, ES modülleri; derleme yok)
  js/hesaplama/           hesaplama motoru: puanlama, tavanlar, havuz, koşullar (saf JavaScript)
  js/sayfalar/            sayfa giriş modülleri ve sihirbaz adımları
  js/bilesenler/          arayüz bileşenleri (koşul kartı, canlı özet, faaliyet formu, pencere ...)
  js/hesap/               form alanları, beyan alanları, etiketler
  js/admin/               yönetim paneli modülleri
  admin/                  yönetim paneli sayfaları
uygulama/                 Node.js API (Express + mysql2 + redis)
  src/                    routes, controllers, services, repositories, middleware, config
  test/                   API testleri
test/                     kök testleri (vitest): hesaplama/, frontend/ (jsdom), ornekler.test.js
ornekler/                 kurgusal örnek hesap dosyaları (JSON)
```

## Hızlı başlangıç

Gerekenler: Docker Desktop (Windows / macOS) ya da Docker Engine + Compose v2 (Linux).

```bash
cp .env.example .env
# Varsayılanlar yalnızca yerel deneme içindir; sunucuya kurmadan önce şifreleri değiştirin (KURULUM.md)
docker compose up -d --build
docker compose ps
```

İlk açılış birkaç dakika sürebilir (imajlar derlenir, MySQL kurulur, kural seti yüklenir). Dört servis de `healthy` olunca site hazırdır.

| Ne | Adres |
|---|---|
| Site | <https://localhost:8443> |
| HTTP (HTTPS'e yönlendirir) | <http://localhost:8080> |
| Yönetim paneli | <https://localhost:8443/admin/> |
| MySQL (yalnızca bu bilgisayardan) | `127.0.0.1:3307` |

Sertifika kendinden imzalıdır; tarayıcı bir kez uyarı verir. Varsayılan yönetici girişi `.env.example` değerleridir: `yonetici@ornek.com` / `Akademik2027Yonetici` (kendi `.env` dosyanızda değiştirdiyseniz onu kullanın). Port, alan adı, sertifika ve üretim ayarları için [KURULUM.md](KURULUM.md).

### Kullanım

1. **Kadro ve alan:** kadronuzu ve temel alanınızı seçin.
2. **Tarihler ve beyanlar:** kadroya göre doktora, doçentlik ve son atama tarihlerini, kural setinin istediği beyanları girin.
3. **Faaliyetler:** yayın, proje ve diğer faaliyetleri ekleyin; canlı özet koşulların durumunu gösterir.
4. **Sonuç:** eksiklerinizin toplu listesini ve her koşul için gerekli, mevcut ve eksik değeri görün; raporu yazdırın ya da JSON olarak indirin.

**Verileri temizle** tarayıcıdaki kaydı siler. **Yeni başvuru** ayrı bir profil açar; önceki başvurular **Başvurularım** altında kalır ve yalnızca onayla silinir.

## Test verileri

[ornekler/](ornekler/) klasöründe on iki kurgusal örnek hesap dosyası vardır: ana sayfada **Kayıtlı hesabı yükle (JSON)** ile bir dosya seçince hesap dolu gelir.

| Dosya | Gösterdiği durum |
|---|---|
| `01` | Doçent, Mühendislik: bütün koşullar sağlanır (post-doktora, YDS) |
| `02` | Doçent, Mimarlık-Sosyal alanı: bütün koşullar sağlanır (TOEFL denkliği) |
| `03` | Profesör, Mühendislik: bütün koşullar sağlanır (YÖKDİL, Ar-Ge projesi) |
| `04` | Profesör: başlıca eserlerin hiçbiri doçentlikten sonra değil |
| `05` | Dr. Öğretim Üyesi: bütün koşullar sağlanır (tezden üretilen faaliyetler, Goethe) |
| `06` | Dr. Öğretim Üyesi: doktora tezinden üretilmiş faaliyet yok |
| `07` | 2. adımda eksik: kısa post-doktora ve süresi dolmuş KPDS |
| `08` | Dr. Öğretim Üyesi yeniden atama (Madde 8) |
| `09` | Tavanlar ve mükerrer kayıtlar |
| `10` | Eski kural seti sürümü ve geçersiz faaliyet kodu uyarıları |
| `11` | Profesör, Mimarlık-Sosyal alanı: bütün koşullar sağlanır (zorunlu açıklamalar dolu) |
| `12` | Eksik ilerleme: iki adımda 10 eksik, Sonuç adımında toplu liste |

Her dosyanın beklenen toplam puanı ve sağlanan koşul sayısı, yönetici test hesabı ve panelde denenebilecek senaryolar [ornekler/README.md](ornekler/README.md) dosyasındadır; bu değerler `test/ornekler.test.js` ile doğrulanır.

## Testler

Gerekenler: Node.js 20.19 veya üzeri (uygulama testleri için Node.js 24).

```bash
npm ci && npm --prefix uygulama ci && npm test
```

`npm test` önce kök testlerini (hesaplama motoru, arayüz bileşenleri, CSP ve lisans denetimleri, örnek dosyalar; vitest + jsdom), ardından `uygulama` testlerini (API, güvenlik, Redis, repository) çalıştırır. Yalnızca kök testleri için `npm run test:kok`. Gerçek MySQL ve Redis gerektiren entegrasyon testleri (`uygulama/test/entegrasyon.test.js`) yalnızca `DB_TEST_HOST`, `DB_TEST_KULLANICI`, `DB_TEST_SIFRE` ya da `REDIS_TEST_HOST` verilince çalışır; aksi hâlde atlanır.

## Katsayıları değiştirme

Puanlar, yazar çarpanları, tavanlar ve koşul eşikleri yönetim panelinden değiştirilir; değişiklik `/api/kural-seti` çıktısına ve sitenin hesaplamasına hemen yansır. Kural setinin sürüm damgası ilerlediği için tarayıcılardaki eski kayıtlar sürüm uyarısı gösterir.

Yönetmelik değerlerinin ilk hâli `db/init/02_kural_seti.sql` dosyasındadır. Mevcut bir kurulumu yeni sürümün kurallarına taşımak için `db/guncellemeler/` betikleri kullanılır (bkz. [KURULUM.md](KURULUM.md#kural-seti-güncelleme-betikleri)).

## Belgeler

| Belge | İçerik |
|---|---|
| [KURULUM.md](KURULUM.md) | Kurulum, ortam değişkenleri, HTTPS, ters vekil, admin hesabı, veritabanı, Redis, yedekleme, güncelleme, eski sürüme dönüş, sorun giderme |
| [ornekler/README.md](ornekler/README.md) | Örnek hesap dosyaları ve beklenen sonuçlar |

## Lisans

Copyright (C) 2026 Ramazan Eren Tepe.

Bu program **GNU Affero Genel Kamu Lisansı sürüm 3 (AGPL-3.0-only)** ile lisanslanmıştır; lisansın sonraki sürümleri kapsam dışıdır. Resmî lisans metni [LICENSE](LICENSE), AGPL-3.0 Madde 7 uyarınca ek atıf şartları [LICENSE-EK-SARTLAR](LICENSE-EK-SARTLAR) dosyasında, özet ve üçüncü taraf bileşenler [NOTICE](NOTICE) dosyasındadır. Lisans sayfası arayüzde `/lisans.html` adresindedir.

AGPL-3.0 Madde 7 uyarınca ek atıf şartları (özet):

- Kaynak koddaki telif ve yazar bildirimleri ile `NOTICE` dosyası korunmalıdır.
- Program ya da değiştirilmiş sürümü ağ üzerinden sunulduğunda arayüzün her sayfasında "© 2026 Ramazan Eren Tepe" atfı ve lisansa / kaynak koda bağlantı görünür olmalı; basılı ve PDF raporlarda da korunmalıdır.
- Değiştirilmiş sürümler özgün sürümden farklı oldukları belirtilerek işaretlenmelidir.
- Yazarın adı yazılı izin olmadan tanıtım ya da onay izlenimi vermek için kullanılamaz.

AGPL gereği, programı değiştirip ağ üzerinden kullanıcılara sunan herkes, değiştirilmiş kaynak kodu o kullanıcılara sunmakla yükümlüdür.

## Sorumluluk notu

Bu araç bir ön kontrol aracıdır. Sonuçlar girilen verilere, kullanıcının beyanlarına ve veritabanındaki katsayılara bağlıdır; belge kontrolü yapılmaz ve **resmî değerlendirmenin yerini tutmaz**. Başvuru öncesinde yönetmeliğin güncel metni ve ilgili birimin değerlendirmesi esas alınmalıdır.
