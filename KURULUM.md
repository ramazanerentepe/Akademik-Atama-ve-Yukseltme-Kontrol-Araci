# Kurulum ve İşletme Kılavuzu

Bu belge, uygulamanın Docker ile kurulumunu, ayarlarını ve günlük işletimini anlatır. Genel tanıtım için [README.md](README.md).

## Gereksinimler

- Docker Desktop (Windows/macOS) ya da Docker Engine + Compose v2.17 veya üstü (Linux). `docker compose version` komutu çalışmalı.
- Boş olması gereken portlar: `8443` (HTTPS), `8080` (HTTP), `3307` (MySQL, yalnızca yerel). Değiştirmek için aşağıdaki tabloya bakın.
- Docker dışında geliştirme için ayrıca Node.js 24.

## Kurulum

```bash
cp .env.example .env
# Varsayılan değerler yerel kullanım için hazırdır; sunucuya kurmadan önce şifreleri ve JWT_GIZLI değerini değiştirin
docker compose up -d --build
docker compose ps
```

### `.env` değişkenleri

`.env` git'e girmez; gerçek gizli değerleri yalnızca orada tutun.

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | evet | MySQL kök parolası. Üretim: `openssl rand -base64 24`. Yalnızca ilk açılışta MySQL'e işlenir (tablonun altındaki nota bakın) |
| `DB_SIFRE` | evet | `uygulama` veritabanı kullanıcısının parolası. Üretim: `openssl rand -base64 24`. Yalnızca ilk açılışta MySQL'e işlenir (tablonun altındaki nota bakın) |
| `JWT_GIZLI` | evet | Admin oturum belirteçlerinin imza anahtarı; en az 32 karakter. Üretim: `openssl rand -base64 48` |
| `ADMIN_EPOSTA` | evet | İlk açılışta oluşturulan yöneticinin e-postası |
| `ADMIN_SIFRE` | evet | İlk yönetici şifresi: 12-200 karakter (en çok 72 bayt), harf ve rakam içermeli, e-postayla aynı olamaz |
| `ADMIN_SIFRE_SIFIRLA` | hayır | `1` verilirse yönetici şifresi `ADMIN_SIFRE` değerine sıfırlanır (bir kez kullanın) |
| `JWT_SURE` | hayır | Belirteç süresi (ör. `8h`, `30m`), varsayılan `8h`; compose uygulamaya aktarır. Değiştirince `docker compose up -d uygulama` yeterlidir |
| `HTTPS_PORT` | hayır | Bilgisayarda yayımlanan HTTPS portu, varsayılan `8443` |
| `HTTP_PORT` | hayır | Bilgisayarda yayımlanan HTTP portu, varsayılan `8080` |
| `HTTPS_DIS_PORT` | hayır | Tarayıcının gördüğü HTTPS portu (HTTP'den yönlendirmede kullanılır); boşsa `HTTPS_PORT`. `443` ise adrese eklenmez |
| `SUNUCU_ALAN_ADI` | hayır | Sitenin dışarıdan görünen adı: alan adı, IPv4 ya da IPv6 (port içermez). Verilirse yönlendirmede sabit kullanılır ve kendinden imzalı sertifikaya eklenir |
| `TLS_SERTIFIKA`, `TLS_ANAHTAR` | hayır | Kendi sertifikanız (ikisi birlikte verilmeli) |
| `MYSQL_YEREL_PORT` | hayır | MySQL'in `127.0.0.1` üzerinde yayımlandığı port, varsayılan `3307` |
| `REDIS_SIFRE` | evet | Redis parolası (uygulama bununla bağlanır). Üretim: `openssl rand -hex 24`. `"` ve `` içermemeli. Değiştirince `docker compose up -d --force-recreate redis uygulama` |

Zorunlu değişkenlerden biri eksikse `docker compose` açıklayıcı bir hata verir ve servisler başlamaz.

**`DB_SIFRE` ve `MYSQL_ROOT_PASSWORD` yalnızca ilk açılışta** (MySQL veri dizini boşken) veritabanına işlenir. Veritabanı oluştuktan sonra bu değerleri `.env` içinde değiştirmek MySQL'deki parolayı değiştirmez; uygulama yeni değerle bağlanamaz ve açılmaz. Değiştirmek için iki yol vardır:

- Veriyi koruyarak: önce MySQL'de parolayı değiştirin, sonra `.env`'i güncelleyip uygulamayı yeniden oluşturun.
  ```bash
  docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "ALTER USER uygulama IDENTIFIED BY \"YENI_SIFRE\";"'
  # .env içinde DB_SIFRE=YENI_SIFRE yapın, sonra:
  docker compose up -d --force-recreate uygulama
  ```
  Kök parola için aynı biçimde `ALTER USER root@localhost IDENTIFIED BY \"...\"` (ve `root@\"%\"`) kullanın; sonra `.env`'i güncelleyin. Yeni parolada `$`, `"` ve `\` karakterlerinden kaçının.
- Veriyi silerek: `docker compose down -v` ardından `docker compose up -d --build`. **Tüm veri (panelde yapılan katsayı değişiklikleri ve admin hesapları dahil) silinir.**

### İlk açılış ve sağlık durumu

İlk açılışta imajlar derlenir, MySQL kurulur ve `db/init` içindeki şema ile kural seti yüklenir; bu birkaç dakika sürebilir. Beklenen durum:

| Servis | Beklenen |
|---|---|
| `mysql` | `Up (healthy)` |
| `redis` | `Up (healthy)` |
| `uygulama` | `Up (healthy)` |
| `apache` | `Up (healthy)` |

Servisler `depends_on: service_healthy` ile sırayla başlar: önce mysql ve redis, sonra uygulama, en son apache. Site: <https://localhost:8443>.

## HTTPS ve sertifika

### Kendinden imzalı sertifika (varsayılan)

Apache ilk açılışta kendinden imzalı bir sertifika üretir ve `apache-tls` volume'ünde saklar; yeniden başlatmalarda parmak izi değişmez. Sertifika `localhost` ve `127.0.0.1` için geçerlidir; `SUNUCU_ALAN_ADI` verilirse o ad da eklenir. Tarayıcı uyarı verir; uyarıyı geçmeden önce parmak izini günlükten doğrulayabilirsiniz:

```bash
docker compose logs apache | grep -i "parmak izi"
```

Sertifikanın bitimine 30 günden az kaldığında ya da `SUNUCU_ALAN_ADI` değiştiğinde sertifika, apache yeniden başlatılınca yeni parmak iziyle yenilenir.

### Kendi sertifikanız

1. Sertifika ve anahtar dosyalarını proje klasöründe bir dizine koyun (örn. `sertifika/sunucu.crt`, `sertifika/sunucu.key`). Dosyalar apache konteynerinde okunabilir olmalıdır.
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

Başlatıcı sertifikayı doğrular: PEM biçimi ve anahtarla eşleşme. Süresi dolmuşsa ya da 30 günden kısa sürede dolacaksa günlüğe uyarı yazar; verilen sertifika otomatik yenilenmez. Yeniledikten sonra `docker compose restart apache` yapın.

### Standart portlar

Sitenin `https://site.ornek.com` gibi portsuz açılması için `.env` içinde `HTTPS_PORT=443` ve `HTTP_PORT=80` verin (`HTTPS_DIS_PORT` boşsa `HTTPS_PORT` kullanılır; `443` adrese eklenmez).

## Ters vekil arkasında

Başka bir ters vekil (nginx, Traefik, bulut yük dengeleyici vb.) kullanıyorsanız vekili **apache'nin 443 portuna** (HTTPS) yönlendirin. Uygulamaya doğrudan bağlanılmaz; uygulama port yayımlamaz.

- Uygulama, deneme sınırlarını (giriş ve şifre denemeleri) gerçek istemci IP'sine göre uygular. `docker-compose.yml` içinde uygulama için `GUVENILIR_VEKIL: "1"` ayarlıdır: uygulamanın önünde tek vekil (apache) vardır ve `X-Forwarded-For` başlığına istemci adresini apache ekler.
- Apache'nin önüne ayrıca bir vekil eklerseniz zincirde iki vekil olur; uygulama servisinde `GUVENILIR_VEKIL` değerini `2` yapın (vekil sayısı kadar) ve dış vekilin `X-Forwarded-For` başlığı eklediğinden emin olun. Sayı gerçek vekil sayısından büyükse istemciler sahte adres bildirebilir; küçükse istemciler aynı IP gibi görünür.
- `GUVENILIR_VEKIL=true` kabul edilmez (tüm başlığa güvenmek olur); sayı ya da IP/alt ağ verin.
- Dış vekil HTTPS'e farklı bir portta çıkıyorsa `HTTPS_DIS_PORT` ve `SUNUCU_ALAN_ADI` değerlerini dışarıdan görünen adrese göre ayarlayın.
- Docker Desktop (Windows/macOS) üzerinde bağlantılar sanal ağdan geldiği için istemci IP'si ağ geçidi adresi (ör. `192.168.65.1`) görünebilir. Bu durumda tüm istemciler deneme sınırında aynı IP sayılır; üretimi Linux üzerinde çalıştırın.

## Admin hesabı

- İlk açılışta, veritabanında admin yoksa `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile bir hesap oluşturulur.
- Sonrasında şifre değiştirme ve yeni admin ekleme **panelden** yapılır (Hesabım ve Adminler sayfaları). Panelde değiştirilen şifre kalıcıdır; değişince eski belirteçler geçersiz olur.
- `.env` içindeki `ADMIN_SIFRE` **mevcut bir hesabın şifresini ezmez**; yalnızca hesap yokken kullanılır.
- Şifreyi unuttuysanız: `.env` içinde yeni `ADMIN_SIFRE` verip `ADMIN_SIFRE_SIFIRLA=1` yapın, uygulamayı yeniden oluşturun, giriş yaptıktan sonra `ADMIN_SIFRE_SIFIRLA` değerini boşaltın:
  ```bash
  docker compose up -d --force-recreate uygulama
  ```
  Bu bayrak açık kaldığı sürece her açılışta şifre sıfırlanır; uygulama bunu günlüğe uyarı olarak yazar.
- Şifre kuralı: 12-200 karakter ve en fazla 72 bayt (Türkçe karakterler 2 bayt sayılır), harf ve rakam içermeli, e-postayla aynı olamaz.
- Girişte 15 dakikada en fazla 10 başarısız deneme yapılabilir; aşılırsa `429` döner. Sayaçlar Redis'tedir; uygulama yeniden başlasa da sıfırlanmaz.

## Redis

Redis (`redis:7.4.10-alpine`) üç iş yapar. Hiçbiri kalıcı veri değildir; silinirse yalnızca önbellek soğur ve sayaçlar sıfırlanır.

| Anahtar | Ne için | Ömrü |
|---|---|---|
| `kural-seti:v1` | `GET /api/kural-seti` yanıtı (JSON). Yanıtta `X-Onbellek: HIT` (Redis'ten), `MISS` (veritabanından kurulup yazıldı) ya da `KAPALI` (Redis kullanılamadı) başlığı görünür | 10 dk; her admin yazmasından (puan, faaliyet, Ek-1, tavan, koşul) sonra silinir |
| `admin:<id>` | Admin oturum doğrulaması (aktif mi, oturum sürümü, e-posta). Her yönetim isteğinde veritabanına gitmemek için | 60 sn; şifre değişimi, pasifleştirme/etkinleştirme ve `ADMIN_SIFRE_SIFIRLA` sonrası silinir, eski belirteçler hemen düşer |
| `sinir:giris:*`, `sinir:yazma:*`, `sinir:sifre:*` | Deneme sınırı sayaçları (giriş, admin yazma, şifre değiştirme) | Sınır penceresi (1-15 dk) |

Admin kural seti ucu (`/api/admin/kural-seti`) önbelleği hiç kullanmaz; panel her zaman veritabanındaki güncel değeri görür.

- **Şifre:** `REDIS_SIFRE` zorunludur; Redis şifresiz bağlantıyı reddeder. Şifre komut satırına yazılmaz (`ps` ya da `docker top` çıktısında görünmez); konteyner açılışta yapılandırmayı standart girdiden okur. Port host'a yayımlanmaz, yalnızca compose iç ağından erişilir. Kendi bilgisayarınızdan bağlanmak isterseniz `docker-compose.yml` içindeki yorum satırındaki `127.0.0.1:6379` bağlamasını açın.
- **Kalıcılık:** AOF açıktır (`redis-veri` volume'ü); Redis yeniden başlayınca sayaçlar ve önbellek korunur. Bellek sınırı 64 MB'tır (`volatile-lru`).
- **Açılış:** Uygulama, Redis'e 60 saniyeye kadar bağlanmayı bekler; bağlanamazsa hata verip çıkar (compose yeniden başlatır).
- **Kesinti davranışı** (Redis durduğunda ya da erişilemediğinde; uygulama bağlantıyı kendiliğinden yeniler):
  - Herkese açık site ve `GET /api/kural-seti` çalışmaya devam eder (veritabanından, `X-Onbellek: KAPALI`).
  - Admin oturum doğrulaması veritabanına düşer; yönetim uçlarının okumaları çalışır.
  - **Giriş, şifre değiştirme ve admin yazma uçları `503 { "hata": "Hizmet geçici olarak kullanılamıyor" }` verir.** Sayaç tutulamazken isteği geçirmek, saldırganın Redis'i düşürerek deneme sınırını aşmasına izin verirdi; bu yüzden bu uçlar kapalı kalır (fail-closed).
  - Kesinti sırasında yapılan bir şifre değişimi ya da kural seti yazması, Redis dönünce eski anahtarı silemeyebilir; eski değer en çok TTL kadar (admin 60 sn, kural seti 10 dk) kalır. Gerekirse aşağıdaki sıfırlamayı kullanın.
  - `GET /api/saglik` (kapsayıcı sağlık denetimi) Redis'e bakmaz, kesintide uygulama `healthy` kalır. Bağımlılık durumunu `GET /api/saglik/hazir` gösterir: veritabanı yanıt vermezse `503`; Redis kesikse `200` ve `"redis": "hata"`.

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

**Dikkat:** `FLUSHALL` tüm giriş/şifre deneme sayaçlarını da sıfırlar; saldırı altındaysanız sınırlar baştan başlar. Veritabanındaki verilere dokunmaz.

## Veritabanı

- `db/init` içindeki dosyalar (şema ve yönetmeliğin ilk değerleri) **yalnızca MySQL veri dizini boşken**, yani ilk açılışta çalışır. Sonradan değiştirmek bu dosyaların yeniden yüklenmesini sağlamaz.
- Veritabanını sıfırlamak için:
  ```bash
  docker compose down -v
  docker compose up -d --build
  ```
  **Dikkat: `down -v` tüm veriyi siler** (panelde yapılan katsayı değişiklikleri, admin hesapları ve şifreleri dahil) ve `apache-tls` volume'ünü de silerek sertifikayı yeniletir.
- Yedek alma:
  ```bash
  docker compose exec mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction akademik_puan' > yedek.sql
  ```
  Geri yükleme (sıfırlanmış, boş bir veritabanına):
  ```bash
  docker compose exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" akademik_puan' < yedek.sql
  ```
- Bilgisayarınızdaki araçlarla (DBeaver, Workbench) `127.0.0.1:3307` adresine, `uygulama` kullanıcısı ve `.env` içindeki `DB_SIFRE` ile bağlanabilirsiniz. Veritabanı adı `akademik_puan`.

## Geliştirme

- **Frontend:** `frontend/` klasörü apache konteynerine bağlanır; dosyayı kaydedip tarayıcıyı yenilemeniz yeterlidir (derleme yok). Dosyalar `no-cache` ile sunulur.
- **Uygulama (Docker içinde):** `uygulama/` değişirse imajı yeniden derleyin:
  ```bash
  docker compose up -d --build uygulama
  ```
- **Apache yapılandırması** değişirse: `docker compose up -d --build apache`.
- **Uygulama Docker dışında:** MySQL konteynerini çalıştırın (`docker compose up -d mysql`), `.env` içine `DB_HOST=127.0.0.1`, `DB_PORT=3307` (ve `DB_KULLANICI=uygulama`) ekleyin; `MYSQL_YEREL_PORT` değiştirdiyseniz `DB_PORT`'a onu yazın. Sonra:
  ```bash
  cd uygulama
  npm ci
  npm run dev
  ```
  `npm run dev` kök `.env` dosyasını okur ve dosya değişince yeniden başlar. Uygulama 8000 portunda dinler; apache'ye bağlı değildir, doğrudan `http://localhost:8000/api/saglik` ile denenebilir.
- **Testler:** `npm ci && npm --prefix uygulama ci && npm test`.

## Güncelleme ve eski kurulumdan geçiş

Yeni sürümü almak için:

```bash
git pull
docker compose up -d --build
```

Veriler `mysql-veri` volume'ünde kalır; `db/init` yeniden çalışmaz.

### Kural seti güncelleme betikleri

Kural setine yeni kural ya da şema değişikliği gelen sürümlerde, mevcut veritabanını güncelleyen betikler `db/guncellemeler/` klasöründedir (tarih sırasıyla). Yeni kurulumlar bunlara gerek duymaz; `db/init` aynı sonucu verir. Betikler yalnızca kural seti tablolarını günceller (`adminler`'e dokunmaz), panelde değiştirdiğiniz sayısal değerleri (eşik, adet) korur ve tekrar çalıştırılabilir; bir şey değiştiyse kural setinin sürüm damgası ilerler, böylece tarayıcılardaki eski kayıtlar sürüm uyarısı gösterir. Önce yedek alın, sonra:

```bash
docker compose exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" akademik_puan' < db/guncellemeler/2026-11-29-beyan-tabanli-kurallar.sql
docker compose exec redis sh -c 'REDISCLI_AUTH="$REDIS_SIFRE" redis-cli --no-auth-warning DEL kural-seti:v1'
```

İkinci komut kural seti önbelleğini siler (yoksa yeni kurallar önbellek süresi, en çok 10 dakika, dolunca görünür). Betik sonunda yazdırılan `degisen_satir` değeri ikinci çalıştırmada 0 olmalıdır.

### Eski kurulumlardan veri taşıma

Önceki sürümler iki biçimde çalışıyordu: (a) yalnızca MySQL çalıştıran eski geliştirme compose'u, (b) tek konteynerde MySQL + API + arayüz. Yeni yapı bunlardan **veri taşımaz**; yeni volume'ler (`mysql-veri`, `redis-veri`, `apache-tls`) sıfırdan oluşur ve eski veriler kullanılmaz.

- Panelde katsayı değiştirmediyseniz yapılacak bir şey yok; yeni kurulum yönetmeliğin ilk değerlerini yükler.
- Panelde katsayı değişikliği yaptıysanız, **eski veritabanı hâlâ duruyorken** kural tablolarını dışa aktarıp yenisine yükleyebilirsiniz. Eski ve yeni şemalar birebir aynıdır (iki tarafta `SHOW CREATE TABLE` çıktısıyla doğrulandı); bu yüzden `--no-create-info` ile yalnızca veri aktarılır.
- **`adminler` tablosunu aktarmamanızı öneririz.** Yeni yönetici `.env` ile oluşur; eski şifre özetlerini ve oturum sürümlerini taşımak gereksizdir.
- Aktarılacak tablolar: `kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari`.

#### (a) Eski geliştirme compose'u (`akademik-puan-mysql` konteyneri, `iskur_mysql_veri` volume'ü)

Kök parola, eski `.env` içindeki `MYSQL_ROOT_PASSWORD` değeridir ve konteynerde aynı adlı ortam değişkeni olarak durur; parola komut satırına yazılmaz:

```bash
docker exec akademik-puan-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --no-create-info --skip-triggers akademik_puan kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari' > katsayilar.sql
```

#### (b) Eski tek konteyner (`akademik-puan` imajı, `akademik-puan-veri` volume'ü)

Kök parola `.env` ile verilmediyse konteynerin `/var/lib/mysql/.kok-sifre` dosyasındadır; aşağıdaki biçim parolayı ekrana basmadan kullanır:

```bash
docker exec akademik-puan sh -c 'MYSQL_PWD="$(cat /var/lib/mysql/.kok-sifre)" mysqldump -uroot -h127.0.0.1 --no-create-info --skip-triggers akademik_puan kural_setleri kategoriler faaliyet_turleri puan_secenekleri yazar_carpanlari tavanlar kosullar baslica_eser_kurallari' > katsayilar.sql
```

Kök parolayı `.env` ile vermişseniz `MYSQL_PWD="$(cat ...)"` yerine `MYSQL_PWD="$MYSQL_ROOT_PASSWORD"` kullanın.

#### Yeni veritabanına yükleme

Yeni veritabanındaki kural tabloları ilk açılışta yönetmeliğin değerleriyle dolu gelir; önce boşaltılmazsa birincil anahtar çakışması olur. Önce yedek alın, sonra yabancı anahtar denetimi kapalıyken tabloları boşaltıp yükleyin:

```bash
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction akademik_puan' > yedek.sql
{
  echo 'SET FOREIGN_KEY_CHECKS=0;'
  for t in baslica_eser_kurallari kosullar tavanlar yazar_carpanlari puan_secenekleri faaliyet_turleri kategoriler kural_setleri; do
    echo "DELETE FROM $t;"
  done
  cat katsayilar.sql
  echo 'SET FOREIGN_KEY_CHECKS=1;'
} | docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot akademik_puan'
```

Uygulamayı yeniden başlatmaya gerek yoktur; kural seti her istekte veritabanından okunur.

#### Eski konteyner ve volume'leri silme

Eski konteyner ve volume'ler artık kullanılmaz. **Silmek sizin kararınızdır; hiçbir şey otomatik silinmez.** Eski veriye ihtiyacınız kalmadığından emin olduğunuzda elle kaldırabilirsiniz:

```bash
docker stop akademik-puan-mysql akademik-puan   # hangisi varsa
docker rm akademik-puan-mysql akademik-puan
docker volume ls          # eski volume adlarını görün (iskur_mysql_veri, akademik-puan-veri)
docker volume rm <volume-adi>
```

Volume'ü silmek geri alınamaz.

## Sorun giderme

- **Servis `healthy` olmuyor:** günlüğe bakın.
  ```bash
  docker compose ps
  docker compose logs mysql
  docker compose logs redis
  docker compose logs uygulama
  docker compose logs apache
  ```
- **`... .env içinde tanımlı olmalı` hatası:** `.env` dosyasında ilgili zorunlu değişken boş ya da eksik.
- **`port is already allocated`:** Aynı portu başka bir program kullanıyor. Programı kapatın ya da `.env` içinde `HTTPS_PORT`, `HTTP_PORT` ya da `MYSQL_YEREL_PORT` değerini değiştirin (HTTPS portunu değiştirdiyseniz adres de değişir: `https://localhost:<port>`).
- **Tarayıcı sertifika uyarısı veriyor:** Kendinden imzalı sertifikada beklenen durumdur. Parmak izini `docker compose logs apache` çıktısıyla karşılaştırıp devam edebilir ya da kendi sertifikanızı kullanabilirsiniz.
- **Apache başlamıyor, günlükte `HATA:` satırı var:** `SUNUCU_ALAN_ADI`, `HTTPS_DIS_PORT` ya da TLS değişkenlerinden biri geçersizdir; hata iletisi hangisi olduğunu söyler.
- **Sayfada "Hizmete ulaşılamıyor" görünüyor ya da `/api` 5xx veriyor:** HTML sayfaları statiktir, uygulama kapalıyken de açılır; uygulama servisi çalışmıyor ya da henüz hazır değilse veri yüklenemez. `docker compose ps` ve `docker compose logs uygulama` ile bakın. (`/hata/503.html` yalnızca yedek bakım sayfasıdır.)
- **`bash\r: No such file or directory`:** Windows'ta Git satır sonlarını CRLF'ye çevirmiş. Depodaki `.gitattributes` bunu önler; dosyayı LF olarak kaydedip yeniden derleyin.
- **Admin girişinde "Çok fazla deneme":** 15 dakika bekleyin. Acil durumda sayacı silmek için Redis bölümündeki sıfırlamaya bakın.
- **`503 Hizmet geçici olarak kullanılamıyor` (giriş ya da yazma):** Redis erişilemiyor. `docker compose ps` ve `docker compose logs redis uygulama` ile bakın; Redis dönünce kendiliğinden düzelir.
