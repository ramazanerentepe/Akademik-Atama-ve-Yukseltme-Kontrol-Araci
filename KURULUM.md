# Kurulum ve İşletme Kılavuzu

Bu belge, uygulamanın Docker ile kurulumunu, ayarlarını ve günlük işletimini anlatır. Genel tanıtım için [README.md](README.md).

## İçindekiler

1. [Gereksinimler](#gereksinimler)
2. [Kurulum](#kurulum) ve [`.env` değişkenleri](#env-değişkenleri)
3. [İlk açılış ve sağlık durumu](#i̇lk-açılış-ve-sağlık-durumu)
4. [HTTPS ve sertifika](#https-ve-sertifika)
5. [Ters vekil arkasında](#ters-vekil-arkasında)
6. [Admin hesabı](#admin-hesabı)
7. [Veritabanı](#veritabanı)
8. [Redis](#redis)
9. [Yedekleme](#yedekleme)
10. [Güncelleme](#güncelleme)
11. [Eski sürüme dönüş](#eski-sürüme-dönüş)
12. [Eski kurulumlardan veri taşıma](#eski-kurulumlardan-veri-taşıma)
13. [Geliştirme](#geliştirme)
14. [Sorun giderme](#sorun-giderme)

## Gereksinimler

- Docker Desktop (Windows / macOS) ya da Docker Engine + Compose v2.17 veya üstü (Linux). `docker compose version` komutu çalışmalı.
- Boş olması gereken portlar: `8443` (HTTPS), `8080` (HTTP), `3307` (MySQL, yalnızca `127.0.0.1`). Değiştirmek için aşağıdaki tabloya bakın.
- Docker dışında geliştirme ve testler için Node.js 24 (kök testleri Node.js 20.19 ile de çalışır).
- Üretim için Linux sunucu önerilir (bkz. [Ters vekil arkasında](#ters-vekil-arkasında), istemci IP notu).

## Kurulum

```bash
cp .env.example .env
# Varsayılan değerler yerel kullanım için hazırdır; sunucuya kurmadan önce şifreleri ve JWT_GIZLI değerini değiştirin
docker compose up -d --build
docker compose ps
```

Compose proje adı `akademik-atama-ve-yukseltme-kontrol-araci` olarak sabittir (`docker-compose.yml` içindeki `name:`); konteyner ve volume adları bu önekle oluşur.

### `.env` değişkenleri

`.env` git'e girmez; gerçek gizli değerleri yalnızca orada tutun. `.env.example` içindeki varsayılanlar herkesçe bilinir ve yalnızca bu bilgisayarda denemek içindir.

| Değişken | Zorunlu | Varsayılan (`.env.example`) | Açıklama ve üretim önerisi |
|---|---|---|---|
| `MYSQL_ROOT_PASSWORD` | evet | `AkademikKok2027` | MySQL kök parolası. Üretim: `openssl rand -base64 24`. Yalnızca ilk açılışta işlenir (aşağıdaki nota bakın) |
| `DB_SIFRE` | evet | `AkademikUygulama2027` | `uygulama` veritabanı kullanıcısının parolası. Üretim: `openssl rand -base64 24`. Yalnızca ilk açılışta işlenir |
| `REDIS_SIFRE` | evet | `AkademikRedis2027` | Redis parolası (uygulama bununla bağlanır). Üretim: `openssl rand -hex 24`. `"` ve `\` içermemeli. Değiştirince `docker compose up -d --force-recreate redis uygulama` |
| `JWT_GIZLI` | evet | yerel deneme anahtarı | Admin oturum belirteçlerinin imza anahtarı; üretimde en az 32 karakter. Üretim: `openssl rand -base64 48`. Değişince tüm oturumlar düşer |
| `JWT_SURE` | hayır | `8h` | Belirteç süresi (ör. `8h`, `30m`). Değiştirince `docker compose up -d uygulama` yeterlidir |
| `ADMIN_EPOSTA` | evet | `yonetici@ornek.com` | İlk açılışta (hesap yoksa) oluşturulan yöneticinin e-postası |
| `ADMIN_SIFRE` | evet | `Akademik2027Yonetici` | İlk yönetici şifresi: 12-200 karakter (en çok 72 bayt), harf ve rakam içermeli, e-postayla aynı olamaz. Üretimde mutlaka değiştirin |
| `ADMIN_SIFRE_SIFIRLA` | hayır | boş | `1` verilirse yönetici şifresi `ADMIN_SIFRE` değerine sıfırlanır; bir kez kullanıp boşaltın |
| `HTTPS_PORT` | hayır | `8443` | Bilgisayarda yayımlanan HTTPS portu. Üretimde genellikle `443` |
| `HTTP_PORT` | hayır | `8080` | Bilgisayarda yayımlanan HTTP portu (HTTPS'e yönlendirir). Üretimde genellikle `80` |
| `HTTPS_DIS_PORT` | hayır | boş (`HTTPS_PORT`) | Tarayıcının gördüğü HTTPS portu; HTTP'den yönlendirmede kullanılır. `443` ise adrese eklenmez |
| `SUNUCU_ALAN_ADI` | hayır | boş | Sitenin dışarıdan görünen adı: alan adı, IPv4 ya da IPv6 (port içermez). Verilirse yönlendirmede sabit kullanılır ve kendinden imzalı sertifikaya eklenir |
| `TLS_SERTIFIKA`, `TLS_ANAHTAR` | hayır | boş | Kendi sertifikanızın konteyner içindeki yolları (ikisi birlikte verilmeli) |
| `MYSQL_YEREL_PORT` | hayır | `3307` | MySQL'in `127.0.0.1` üzerinde yayımlandığı port |

Zorunlu değişkenlerden biri eksikse `docker compose` açıklayıcı bir hata verir (`... .env içinde tanımlı olmalı`) ve servisler başlamaz. Uygulama üretim kipinde (`NODE_ENV=production`) zayıf `JWT_GIZLI` değerini kabul etmez.

Compose'un uygulamaya kendisi verdiği, `.env` ile değiştirilmeyen değerler: `DB_HOST=mysql`, `DB_PORT=3306`, `DB_ADI=akademik_puan`, `DB_KULLANICI=uygulama`, `REDIS_HOST=redis`, `REDIS_PORT=6379`, `GUVENILIR_VEKIL=1`, `NODE_ENV=production`.

**`DB_SIFRE` ve `MYSQL_ROOT_PASSWORD` yalnızca ilk açılışta** (MySQL veri dizini boşken) veritabanına işlenir. Veritabanı oluştuktan sonra bu değerleri `.env` içinde değiştirmek MySQL'deki parolayı değiştirmez; uygulama yeni değerle bağlanamaz ve açılmaz. Değiştirmek için iki yol vardır:

- Veriyi koruyarak: önce MySQL'de parolayı değiştirin, sonra `.env`'i güncelleyip uygulamayı yeniden oluşturun.
  ```bash
  docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "ALTER USER uygulama IDENTIFIED BY \"YENI_SIFRE\";"'
  # .env içinde DB_SIFRE=YENI_SIFRE yapın, sonra:
  docker compose up -d --force-recreate uygulama
  ```
  Kök parola için aynı biçimde `ALTER USER root@localhost IDENTIFIED BY \"...\"` (ve `root@\"%\"`) kullanın; sonra `.env`'i güncelleyin. Yeni parolada `$`, `"` ve `\` karakterlerinden kaçının.
- Veriyi silerek: `docker compose down -v` ardından `docker compose up -d --build`. **Tüm veri (panelde yapılan katsayı değişiklikleri ve admin hesapları dahil) silinir.**

## İlk açılış ve sağlık durumu

İlk açılışta imajlar derlenir, MySQL kurulur ve `db/init` içindeki şema ile kural seti yüklenir; bu birkaç dakika sürebilir. Servisler `depends_on: service_healthy` ile sırayla başlar: önce mysql ve redis, sonra uygulama, en son apache.

| Servis | Sağlık denetimi | Beklenen |
|---|---|---|
| `mysql` | `mysqladmin ping -h 127.0.0.1` (5 sn aralık) | `Up (healthy)` |
| `redis` | `redis-cli ping` → `PONG` (şifre `REDISCLI_AUTH` ile) | `Up (healthy)` |
| `uygulama` | `GET /api/saglik` (imajdaki `HEALTHCHECK`, 15 sn aralık) | `Up (healthy)` |
| `apache` | `wget http://127.0.0.1/saglik.txt` (10 sn aralık) | `Up (healthy)` |

Site: <https://localhost:8443>. Bağımlılıkların (veritabanı, Redis) anlık durumu: `https://localhost:8443/api/saglik/hazir`.

## HTTPS ve sertifika

### Kendinden imzalı sertifika (varsayılan)

Apache ilk açılışta kendinden imzalı bir sertifika üretir ve `apache-tls` volume'ünde saklar; yeniden başlatmalarda parmak izi değişmez. Sertifika `localhost` ve `127.0.0.1` için geçerlidir; `SUNUCU_ALAN_ADI` verilirse o ad da eklenir. Tarayıcı uyarı verir; uyarıyı geçmeden önce parmak izini günlükten doğrulayabilirsiniz:

```bash
docker compose logs apache | grep -i "parmak izi"
```

Sertifikanın bitimine 30 günden az kaldığında ya da `SUNUCU_ALAN_ADI` değiştiğinde sertifika, apache yeniden başlatılınca yeni parmak iziyle yenilenir.

### Kendi sertifikanız

1. Sertifika ve anahtar dosyalarını proje klasöründe bir dizine koyun (ör. `sertifika/sunucu.crt`, `sertifika/sunucu.key`). Dosyalar apache konteynerinde okunabilir olmalıdır.
2. `docker-compose.yml` içinde apache servisinin `volumes` bölümündeki yorum satırını açın:
   ```yaml
   - ./sertifika:/sertifika:ro
   ```
3. `.env` içine ekleyin:
   ```
   TLS_SERTIFIKA=/sertifika/sunucu.crt
   TLS_ANAHTAR=/sertifika/sunucu.key
   SUNUCU_ALAN_ADI=site.ornek.com
   ```
4. `docker compose up -d` ile apache'yi yeniden oluşturun.

Başlatıcı (`apache/baslat.sh`) sertifikayı doğrular: PEM biçimi ve anahtarla eşleşme. Süresi dolmuşsa ya da 30 günden kısa sürede dolacaksa günlüğe uyarı yazar; verilen sertifika otomatik yenilenmez. Yeniledikten sonra `docker compose restart apache` yapın. Apache yapılandırması her açılışta `httpd -t` ile denetlenir; geçersizse konteyner `HATA:` satırıyla durur.

TLS ayarları: yalnızca TLS 1.2 ve 1.3, ileri gizlilikli (ECDHE / DHE) AEAD şifre takımları, HSTS (`max-age=31536000; includeSubDomains`).

### Standart portlar

Sitenin `https://site.ornek.com` gibi portsuz açılması için `.env` içinde `HTTPS_PORT=443` ve `HTTP_PORT=80` verin (`HTTPS_DIS_PORT` boşsa `HTTPS_PORT` kullanılır; `443` adrese eklenmez).

## Ters vekil arkasında

Başka bir ters vekil (nginx, Traefik, bulut yük dengeleyici vb.) kullanıyorsanız vekili **apache'nin HTTPS portuna** yönlendirin. Uygulamaya doğrudan bağlanılmaz; uygulama port yayımlamaz.

- Uygulama, deneme sınırlarını (giriş ve şifre denemeleri) gerçek istemci IP'sine göre uygular. `docker-compose.yml` içinde uygulama için `GUVENILIR_VEKIL: "1"` ayarlıdır: uygulamanın önünde tek vekil (apache) vardır ve `X-Forwarded-For` başlığına istemci adresini apache ekler.
- Apache'nin önüne ayrıca bir vekil eklerseniz zincirde iki vekil olur; `docker-compose.yml` içinde uygulama servisinin `GUVENILIR_VEKIL` değerini `2` yapın (vekil sayısı kadar) ve dış vekilin `X-Forwarded-For` başlığı eklediğinden emin olun. Sayı gerçek vekil sayısından büyükse istemciler sahte adres bildirebilir; küçükse istemciler aynı IP gibi görünür.
- `GUVENILIR_VEKIL=true` kabul edilmez (tüm başlığa güvenmek olur); sayı ya da IP / alt ağ verin.
- Dış vekil HTTPS'e farklı bir portta çıkıyorsa `HTTPS_DIS_PORT` ve `SUNUCU_ALAN_ADI` değerlerini dışarıdan görünen adrese göre ayarlayın.
- Docker Desktop (Windows / macOS) üzerinde bağlantılar sanal ağdan geldiği için istemci IP'si ağ geçidi adresi (ör. `192.168.65.1`) görünebilir. Bu durumda tüm istemciler deneme sınırında aynı IP sayılır; üretimi Linux üzerinde çalıştırın.

## Admin hesabı

- İlk açılışta, veritabanında admin yoksa `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile bir hesap oluşturulur. Şifre açılıştan sonra uygulamanın ortamından ve belleğinden silinir.
- Sonrasında şifre değiştirme ve yeni admin ekleme **panelden** yapılır (Hesabım ve Adminler sayfaları). Panelde değiştirilen şifre kalıcıdır; değişince oturum sürümü artar ve eski belirteçler geçersiz olur.
- `.env` içindeki `ADMIN_SIFRE` **mevcut bir hesabın şifresini ezmez**; yalnızca hesap yokken kullanılır.
- Şifre kuralı: 12-200 karakter ve en fazla 72 bayt (Türkçe karakterler 2 bayt sayılır), harf ve rakam içermeli, e-postayla aynı olamaz.
- Deneme sınırları (sayaçlar Redis'tedir; uygulama yeniden başlasa da sıfırlanmaz):

  | Uç | Sınır | Aşılınca |
  |---|---|---|
  | `POST /api/admin/giris` | 15 dakikada 10 başarısız deneme (IP başına) | `429` |
  | `POST /api/admin/sifre` | 15 dakikada 5 başarısız deneme (admin başına) | `429` |
  | Yönetim yazmaları (`POST`, `PATCH`, `PUT` `/api/admin/*`) | dakikada 120 istek (IP başına) | `429` |

### Şifre sıfırlama

Şifreyi unuttuysanız: `.env` içinde yeni `ADMIN_SIFRE` verip `ADMIN_SIFRE_SIFIRLA=1` yapın ve uygulamayı yeniden oluşturun:

```bash
docker compose up -d --force-recreate uygulama
```

Giriş yaptıktan sonra `ADMIN_SIFRE_SIFIRLA` değerini boşaltıp uygulamayı bir kez daha yeniden oluşturun. Bu bayrak açık kaldığı sürece her açılışta şifre sıfırlanır; uygulama bunu günlüğe uyarı olarak yazar. Sıfırlama `ADMIN_EPOSTA` hesabına uygulanır, oturum sürümünü artırır ve Redis'teki oturum doğrulama önbelleğini siler.

## Veritabanı

- Veritabanı adı `akademik_puan`, karakter seti `utf8mb4` / `utf8mb4_turkish_ci`, saat dilimi UTC. Tablolar ve ilişkiler: `db/init/01_sema.sql`.
- `db/init` içindeki dosyalar (şema ve yönetmeliğin ilk değerleri) **yalnızca MySQL veri dizini boşken**, yani ilk açılışta çalışır. Sonradan değiştirmek bu dosyaların yeniden yüklenmesini sağlamaz; mevcut kurulumlar `db/guncellemeler/` betikleriyle güncellenir (aşağıda).
- Veritabanını sıfırlamak için:
  ```bash
  docker compose down -v
  docker compose up -d --build
  ```
  **Dikkat: `down -v` tüm veriyi siler** (panelde yapılan katsayı değişiklikleri, admin hesapları ve şifreleri dahil); `redis-veri` ve `apache-tls` volume'lerini de silerek sertifikayı yeniletir.
- Bilgisayarınızdaki araçlarla (DBeaver, Workbench) `127.0.0.1:3307` adresine, `uygulama` kullanıcısı ve `.env` içindeki `DB_SIFRE` ile bağlanabilirsiniz. `uygulama` kullanıcısının yetkisi yalnızca `akademik_puan` veritabanıyla sınırlıdır.

### Kural seti güncelleme betikleri

Kural setine yeni kural ya da şema değişikliği gelen sürümlerde, mevcut veritabanını güncelleyen betikler `db/guncellemeler/` klasöründedir (tarih sırasıyla). Yeni kurulumlar bunlara gerek duymaz; `db/init` aynı sonucu verir.

Betikler yalnızca kural seti tablolarını günceller (`adminler`'e dokunmaz), panelde değiştirdiğiniz sayısal değerleri (eşik, adet) korur ve tekrar çalıştırılabilir. Bir şey değiştiyse kural setinin sürüm damgası ilerler; tarayıcılardaki eski kayıtlar sürüm uyarısı gösterir.

| Betik | İçerik |
|---|---|
| `2026-11-29-beyan-tabanli-kurallar.sql` | `tavanlar.tip`'e `MUKERRER_ESER` ve `MUKERRER_ATIF`; mükerrer eser ve aynı yayındaki atıf kuralları; C-2 (BKCI, Scopus) koşullarında dizin beyanı süzgeci; Madde 6 başlıca eser seçenekleri (ilk yazar, 3 adet A-3b / D-1, C-2 BKCI / Scopus, patent) |
| `2026-12-16-toplanti-kararlari.sql` | R-2 ödül seçeneklerinin adları (TÜBİTAK, TÜBA, YÖK 150; eşdeğer kurum 75); tez savunma jürisi ve TİK üye sayıları (H-2, H-3); aynı toplantıda türüne bakılmaksızın en çok 2 bildiri; yeniden atamada H-1 ve G için yıldan bağımsız 5 puan; Madde 12d'de önce 35 puan sınırı; Madde 13c / 14c ikamesinde doktora sonrası yayınlar |
| `2026-12-26-yabanci-dil-sinavlari.sql` | Yeni `dil_sinavlari` ve `dil_sinavi_denklikleri` tabloları: KPDS, ÜDS, YDS, e-YDS ve 15 eşdeğer sınav, KPDS/ÜDS/YDS/e-YDS karşılıkları (ÖSYM Eşdeğerlikler Dokümanı, 11.03.2025) ve 5 yıllık geçerlilik. Yeni sürüm bu tabloları okur: betiği **imajları yeniden derlemeden önce** çalıştırın |
| `2026-12-26b-beyan-detaylari.sql` | Madde 7.2 ve 7.3 ayrıntıları (üniversite; proje kaynağı, ekibi, tarihleri, rolü); Madde 9d / 10d tezden üretilen faaliyetlerin faaliyet kayıtlarından sayılması (ayrı beyan koşulu kaldırılır) |
| `2026-12-26c-yokdil.sql` | YÖKDİL merkezi sınavlara eklenir: puanı doğrudan sayılır, 5 yıl geçerlidir |
| `2026-12-26d-zorunlu-aciklamalar.sql` | Madde 7.1'de kuruluş adı, yayın adı ve yayın tarihi; ayrıntısı sorulmayan beyanlarda zorunlu açıklama |

Önce [yedek alın](#yedekleme), sonra betiği (örnekte en yenisi) çalıştırıp kural seti önbelleğini silin:

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot akademik_puan' < db/guncellemeler/2026-12-26d-zorunlu-aciklamalar.sql
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning DEL kural-seti:v1'
```

Betik sonunda `degisen_satir` değerini yazdırır; ikinci çalıştırmada `0` olmalıdır. Önbellek silinmezse yeni kurallar önbellek süresi (en çok 10 dakika) dolunca görünür. Birden çok betik varsa dosya adı sırasıyla çalıştırın:

```bash
for f in db/guncellemeler/*.sql; do
  echo "== $f"
  docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot akademik_puan' < "$f"
done
```

## Redis

Redis (`redis:7.4.10-alpine`) üç iş yapar. Hiçbiri kalıcı veri değildir; silinirse yalnızca önbellek soğur ve sayaçlar sıfırlanır.

| Anahtar | Ne için | Ömrü |
|---|---|---|
| `kural-seti:v1` | `GET /api/kural-seti` yanıtı (JSON). Yanıtta `X-Onbellek: HIT` (Redis'ten), `MISS` (veritabanından kurulup yazıldı) ya da `KAPALI` (Redis kullanılamadı) başlığı görünür | 10 dk; her admin yazmasından (puan, faaliyet, Ek-1, tavan, koşul) sonra silinir |
| `admin:<id>` | Admin oturum doğrulaması (aktif mi, oturum sürümü, e-posta). Her yönetim isteğinde veritabanına gitmemek için | 60 sn; şifre değişimi, pasifleştirme / etkinleştirme ve `ADMIN_SIFRE_SIFIRLA` sonrası silinir, eski belirteçler hemen düşer |
| `sinir:giris:*`, `sinir:yazma:*`, `sinir:sifre:*` | Deneme sınırı sayaçları (giriş, admin yazma, şifre değiştirme) | Sınır penceresi (1-15 dk) |

Admin kural seti ucu (`/api/admin/kural-seti`) önbelleği hiç kullanmaz; panel her zaman veritabanındaki güncel değeri görür.

- **Şifre:** `REDIS_SIFRE` zorunludur; Redis şifresiz bağlantıyı reddeder. Şifre komut satırına yazılmaz (`ps` ya da `docker top` çıktısında görünmez); konteyner açılışta yapılandırmayı standart girdiden okur. Uygulama da bağlandıktan sonra şifreyi ortamından siler.
- **Erişim:** Port host'a yayımlanmaz, yalnızca compose iç ağından erişilir. Kendi bilgisayarınızdan bağlanmak isterseniz `docker-compose.yml` içindeki yorum satırındaki `127.0.0.1:6379` bağlamasını açın.
- **Kalıcılık:** AOF açıktır (`redis-veri` volume'ü); Redis yeniden başlayınca sayaçlar ve önbellek korunur. Bellek sınırı 64 MB'tır (`volatile-lru`).
- **Açılış:** Uygulama, Redis'e 60 saniyeye kadar bağlanmayı bekler; bağlanamazsa hata verip çıkar (compose yeniden başlatır).
- **Kesinti davranışı** (Redis durduğunda ya da erişilemediğinde; uygulama bağlantıyı kendiliğinden yeniler):
  - Herkese açık site ve `GET /api/kural-seti` çalışmaya devam eder (veritabanından, `X-Onbellek: KAPALI`).
  - Admin oturum doğrulaması veritabanına düşer; yönetim uçlarının okumaları çalışır.
  - **Giriş, şifre değiştirme ve admin yazma uçları `503 { "hata": "Hizmet geçici olarak kullanılamıyor" }` verir.** Sayaç tutulamazken isteği geçirmek, saldırganın Redis'i düşürerek deneme sınırını aşmasına izin verirdi; bu yüzden bu uçlar kapalı kalır (fail-closed).
  - Kesinti sırasında yapılan bir şifre değişimi ya da kural seti yazması, Redis dönünce eski anahtarı silemeyebilir; eski değer en çok TTL kadar (admin 60 sn, kural seti 10 dk) kalır. Gerekirse aşağıdaki sıfırlamayı kullanın.
  - `GET /api/saglik` (konteyner sağlık denetimi) Redis'e bakmaz, kesintide uygulama `healthy` kalır. Bağımlılık durumunu `GET /api/saglik/hazir` gösterir: veritabanı yanıt vermezse `503`; Redis kesikse `200` ve `"redis": "hata"`.

İnceleme ve sıfırlama:

```bash
# Redis konsolu (şifre komut satırına yazılmaz; konteynerin kendi ortam değişkeni kullanılır)
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli'
# tek komutla anahtarları listeleme:
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning KEYS "*"'
# yalnızca kural seti önbelleğini sil (ör. veritabanını doğrudan değiştirdiyseniz):
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning DEL kural-seti:v1'
# TÜM Redis verisini sil (önbellek soğur, deneme sayaçları ve admin doğrulama önbelleği sıfırlanır):
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning FLUSHALL'
```

**Dikkat:** `FLUSHALL` tüm giriş / şifre deneme sayaçlarını da sıfırlar; saldırı altındaysanız sınırlar baştan başlar. Veritabanındaki verilere dokunmaz.

## Yedekleme

Kalıcı veri yalnızca MySQL'dedir (kural seti ve admin hesapları). Redis yedeklenmez (önbellek ve sayaçlar kendiliğinden yeniden oluşur). Yedeklenmesi gerekenler:

| Ne | Nasıl |
|---|---|
| Veritabanı | Aşağıdaki `mysqldump` komutu (düzenli ve her güncellemeden önce) |
| `.env` | Güvenli bir yerde ayrı saklayın (gizli değerler içerir; depoya girmez) |
| Kendi sertifikanız | `sertifika/` klasörünü kendi yönteminizle saklayın |
| Kendinden imzalı sertifika | İsteğe bağlı; kaybolursa yeni parmak iziyle yeniden üretilir |

Yedek alma:

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction akademik_puan' > yedek-$(date +%Y%m%d).sql
```

Geri yükleme (dökümde her tablo için `DROP TABLE IF EXISTS` vardır; mevcut tabloların yerine geçer):

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot akademik_puan' < yedek-20270401.sql
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning FLUSHALL'
```

İkinci komut, geri yüklenen veriyle çelişebilecek kural seti ve oturum önbelleğini temizler.

## Güncelleme

Yeni sürümü almak için:

1. Veritabanının [yedeğini alın](#yedekleme).
2. Kodu güncelleyin:
   ```bash
   git pull
   ```
3. Yeni sürümle gelen `db/guncellemeler/` betiklerini [tarih sırasıyla çalıştırın](#kural-seti-güncelleme-betikleri) (daha önce çalıştırdıklarınızı tekrar çalıştırmak zararsızdır).
4. İmajları yeniden derleyip servisleri yeniden oluşturun:
   ```bash
   docker compose up -d --build
   docker compose ps
   ```
5. Kural seti önbelleğini silin:
   ```bash
   docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning DEL kural-seti:v1'
   ```

Veriler `mysql-veri` volume'ünde kalır; `db/init` yeniden çalışmaz. Kullanıcıların tarayıcısındaki kayıtlar korunur; kural seti sürümü değiştiyse yüklenirken sürüm uyarısı gösterilir.

## Eski sürüme dönüş

Önceki sürümler git geçmişinde durur; ayrı branch tutulmaz. Dönmek istediğiniz sürümün commit'ini bulup ona geçin:

```bash
# 1) Önce mevcut veritabanının yedeğini alın (Yedekleme bölümü)
# 2) Sürümü bulun ve ona geçin
git log --oneline
git checkout <commit>
# 3) Servisleri o sürümle yeniden derleyin
docker compose up -d --build
```

**Veritabanı uyumu:** `2026-11-29-beyan-tabanli-kurallar.sql` uygulanmış (ya da bu sürümün `db/init` dosyalarıyla kurulmuş) bir veritabanında tavan tablosunda `MUKERRER_ESER` / `MUKERRER_ATIF` satırları bulunur; bu kuralları tanımayan eski bir sürümün hesaplama motoru kural setini yükleyemez. Böyle bir sürüme dönmeden önce güncelleme öncesinde aldığınız [yedeği](#yedekleme) geri yükleyin ya da veritabanını o sürümün ilk değerleriyle sıfırlayın (`docker compose down -v`, ardından `docker compose up -d --build`; panelde yapılan değişiklikler ve admin hesapları silinir). Kullanıcıların tarayıcıda kaydettiği hesaplar eski sürümde de yüklenir; yeni beyan alanları yok sayılır.

Güncel sürüme geri dönmek için: `git checkout main`, sonra [Güncelleme](#güncelleme) adımları.

## Eski kurulumlardan veri taşıma

Bu yapıdan önceki iki kurulum biçimi vardı: (a) yalnızca MySQL çalıştıran eski geliştirme compose'u, (b) tek konteynerde MySQL + API + arayüz. Bugünkü yapı bunlardan **veri taşımaz**; yeni volume'ler (`mysql-veri`, `redis-veri`, `apache-tls`) sıfırdan oluşur.

- Panelde katsayı değiştirmediyseniz yapılacak bir şey yok; yeni kurulum yönetmeliğin ilk değerlerini yükler.
- Panelde katsayı değişikliği yaptıysanız, **eski veritabanı hâlâ duruyorken** kural tablolarını dışa aktarıp yenisine yükleyebilirsiniz. Eski ve yeni şemalar aynıdır; bu yüzden `--no-create-info` ile yalnızca veri aktarılır. Ardından `db/guncellemeler/` betiklerini çalıştırın.
- **`adminler` tablosunu aktarmamanızı öneririz.** Yeni yönetici `.env` ile oluşur; eski şifre özetlerini ve oturum sürümlerini taşımak gereksizdir.
- Aktarılacak tablolar: `kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari`.

(a) Eski geliştirme compose'u (`akademik-puan-mysql` konteyneri). Kök parola konteynerde `MYSQL_ROOT_PASSWORD` ortam değişkeni olarak durur; komut satırına yazılmaz:

```bash
docker exec akademik-puan-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --no-create-info --skip-triggers akademik_puan kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari' > katsayilar.sql
```

(b) Eski tek konteyner (`akademik-puan` konteyneri). Kök parola `.env` ile verilmediyse konteynerin `/var/lib/mysql/.kok-sifre` dosyasındadır; aşağıdaki biçim parolayı ekrana basmadan kullanır (`.env` ile verdiyseniz `MYSQL_PWD="$MYSQL_ROOT_PASSWORD"` kullanın):

```bash
docker exec akademik-puan sh -c 'MYSQL_PWD="$(cat /var/lib/mysql/.kok-sifre)" mysqldump -uroot -h127.0.0.1 --no-create-info --skip-triggers akademik_puan kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari' > katsayilar.sql
```

Yeni veritabanına yükleme: kural tabloları ilk açılışta dolu gelir; önce boşaltılmazsa birincil anahtar çakışması olur. Önce yedek alın, sonra yabancı anahtar denetimi kapalıyken tabloları boşaltıp yükleyin:

```bash
{
  echo 'SET FOREIGN_KEY_CHECKS=0;'
  for t in baslica_eser_kurallari kosullar tavanlar yazar_carpanlari puan_secenekleri faaliyet_turleri kategoriler kural_setleri; do
    echo "DELETE FROM $t;"
  done
  cat katsayilar.sql
  echo 'SET FOREIGN_KEY_CHECKS=1;'
} | docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot akademik_puan'
```

Ardından `db/guncellemeler/` betiklerini çalıştırıp kural seti önbelleğini silin. Eski konteyner ve volume'ler otomatik silinmez; ihtiyacınız kalmadığından emin olunca `docker stop`, `docker rm` ve `docker volume rm <volume-adi>` ile elle kaldırabilirsiniz (volume silmek geri alınamaz).

## Geliştirme

- **Frontend:** `frontend/` klasörü apache konteynerine salt okunur bağlanır; dosyayı kaydedip tarayıcıyı yenilemeniz yeterlidir (derleme yok). HTML, CSS ve JS dosyaları `no-cache` ile sunulur. Üretimde bu bağlamayı kaldırıp imajdaki kopyayı kullanabilirsiniz.
- **Uygulama (Docker içinde):** `uygulama/` ya da `frontend/js/hesaplama` değişirse imajı yeniden derleyin (uygulama imajı kural seti doğrulaması için hesaplama motorunu içerir):
  ```bash
  docker compose up -d --build uygulama
  ```
- **Apache yapılandırması** değişirse: `docker compose up -d --build apache`.
- **Uygulama Docker dışında:** MySQL ve Redis konteynerlerini çalıştırın (`docker compose up -d mysql redis`), Redis için `docker-compose.yml` içindeki `127.0.0.1:6379` port satırını açın. `.env` içine `DB_HOST=127.0.0.1`, `DB_PORT=3307`, `DB_KULLANICI=uygulama`, `REDIS_HOST=127.0.0.1` ekleyin (`MYSQL_YEREL_PORT` değiştirdiyseniz `DB_PORT`'a onu yazın). Sonra:
  ```bash
  cd uygulama
  npm ci
  npm run dev
  ```
  `npm run dev` kök `.env` dosyasını okur ve dosya değişince yeniden başlar. Uygulama 8000 portunda dinler; doğrudan `http://localhost:8000/api/saglik` ile denenebilir.
- **Testler:** `npm ci && npm --prefix uygulama ci && npm test`.

## Sorun giderme

- **Servis `healthy` olmuyor:** günlüğe bakın.
  ```bash
  docker compose ps
  docker compose logs mysql redis uygulama apache
  ```
- **`... .env içinde tanımlı olmalı` hatası:** `.env` dosyasında ilgili zorunlu değişken boş ya da eksik.
- **`port is already allocated`:** Aynı portu başka bir program kullanıyor. Programı kapatın ya da `.env` içinde `HTTPS_PORT`, `HTTP_PORT` ya da `MYSQL_YEREL_PORT` değerini değiştirin (HTTPS portunu değiştirdiyseniz adres de değişir: `https://localhost:<port>`).
- **Tarayıcı sertifika uyarısı veriyor:** Kendinden imzalı sertifikada beklenen durumdur. Parmak izini `docker compose logs apache` çıktısıyla karşılaştırıp devam edebilir ya da kendi sertifikanızı kullanabilirsiniz.
- **Apache başlamıyor, günlükte `HATA:` satırı var:** `SUNUCU_ALAN_ADI`, `HTTPS_DIS_PORT` ya da TLS değişkenlerinden biri geçersizdir; hata iletisi hangisi olduğunu söyler.
- **Uygulama açılmıyor, günlükte `Açılış başarısız`:** Çoğunlukla `DB_SIFRE` ya da `MYSQL_ROOT_PASSWORD` ilk açılıştan sonra `.env`'de değiştirilmiştir (bkz. [`.env` değişkenleri](#env-değişkenleri) altındaki not) ya da `REDIS_SIFRE` değişmiş ama redis yeniden oluşturulmamıştır (`docker compose up -d --force-recreate redis uygulama`).
- **Sayfada "Hizmete ulaşılamıyor" görünüyor ya da `/api` 5xx veriyor:** HTML sayfaları statiktir, uygulama kapalıyken de açılır; uygulama servisi çalışmıyor ya da henüz hazır değilse veri yüklenemez. `docker compose ps` ve `docker compose logs uygulama` ile bakın. (`/hata/503.html` yalnızca yedek bakım sayfasıdır.)
- **Güncellemeden sonra yeni kurallar görünmüyor:** `db/guncellemeler/` betikleri çalıştırılmamış ya da kural seti önbelleği silinmemiştir (bkz. [Kural seti güncelleme betikleri](#kural-seti-güncelleme-betikleri)). Yanıt başlığındaki `X-Onbellek` değeri önbellekten gelip gelmediğini gösterir.
- **`bash\r: No such file or directory`:** Windows'ta Git satır sonlarını CRLF'ye çevirmiş. Depodaki `.gitattributes` bunu önler; dosyayı LF olarak kaydedip yeniden derleyin.
- **Admin girişinde "Çok fazla deneme":** 15 dakika bekleyin. Acil durumda sayaçları silmek için [Redis](#redis) bölümündeki sıfırlamaya bakın.
- **`503 Hizmet geçici olarak kullanılamıyor` (giriş ya da yazma):** Redis erişilemiyor. `docker compose ps` ve `docker compose logs redis uygulama` ile bakın; Redis dönünce kendiliğinden düzelir.
