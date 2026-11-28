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

**http://localhost:5173/admin** adresinde `.env` içindeki `ADMIN_EPOSTA` ve `ADMIN_SIFRE` ile giriş yapılır. Panelden puanlar, Ek-1 çarpanları, tavanlar ve koşul eşikleri düzenlenir. Değişiklikler kaydedildiği anda sitede geçerli olur; kod değişikliği gerekmez. `db:seed` yeniden çalıştırılırsa panelde yapılan değişiklikler sıfırlanır; panelden eklenen adminler silinir ve admin hesabı `.env` içindeki şifreyle yeniden oluşturulur.

Şema değiştirirken yeni migration üretmek için `npm run db:migrate -w @akademik-puan/sunucu -- --name <ad>` kullanılır.

> Sonuçlar yalnızca girilen değerlere göre hesaplanır; resmî değerlendirmenin yerini tutmaz.

## Docker ile çalıştırma

MySQL 8.4, API ve derlenmiş arayüz tek bir konteynerde çalışır. Site yalnızca **HTTPS** üzerinden sunulur (8443); 8080 portu yalnızca HTTPS'e yönlendirir.

```bash
docker build -t akademik-puan .
docker run -d --name akademik-puan -p 8443:8443 -p 8080:8080 \
  -e ADMIN_EPOSTA=admin@ornek.com \
  -e ADMIN_SIFRE=guclu-bir-sifre-123 \
  -e JWT_GIZLI="$(openssl rand -base64 48)" \
  -v akademik-puan-veri:/var/lib/mysql \
  akademik-puan
```


- Site **https://localhost:8443**, admin paneli **https://localhost:8443/admin** adresindedir. `http://localhost:8080` adresi aynı yola HTTPS'e 301 ile yönlendirir.
- `ADMIN_EPOSTA`, `ADMIN_SIFRE` ve `JWT_GIZLI` zorunludur; eksikse konteyner Türkçe bir hata verip kapanır. `JWT_GIZLI` en az 32 karakter olmalıdır (üretim önerisi: `openssl rand -base64 48`). İsteğe bağlı: `MYSQL_ROOT_PASSWORD` (verilmezse üretilir ve volume içinde saklanır), `JWT_SURE`.
- Veriler `/var/lib/mysql` volume'ündedir. İlk açılışta migration ve seed uygulanır; sonraki açılışlarda seed atlanır, admin düzenlemeleri korunur.
- API ve Prisma betikleri root olarak değil, yetkisiz `sunucu` kullanıcısıyla (UID/GID 10001) çalışır; MySQL'e root yerine yalnızca `akademik_puan` veritabanında yetkili `uygulama` kullanıcısıyla (yalnızca 127.0.0.1) bağlanır. Bu kullanıcının parolası ilk açılışta üretilir ve volume içinde saklanır.
- İmaj Node.js 24 LTS ve gerekli Prisma motorlarını içerir; konteyner açılırken internete erişmesi gerekmez.
- Seed'i baştan yüklemek için konteyneri durdurup kaldırın ve volume'ü silin: `docker rm -f akademik-puan && docker volume rm akademik-puan-veri`.
- Konteyneri `docker stop -t 30 akademik-puan` ile durdurun; MySQL'in temiz kapanması için süre tanır.
- İlk açılış (MySQL ilklendirmesi) yavaş bir diskte birkaç dakika sürebilir (en fazla 5 dakika beklenir); durumu `docker ps` (healthy) veya `docker logs akademik-puan` ile izleyin.

### HTTPS ve sertifika

- **Kendinden imzalı sertifika (varsayılan).** `TLS_SERTIFIKA`/`TLS_ANAHTAR` verilmezse ilk açılışta konteyner kendinden imzalı bir sertifika üretir (825 gün, `localhost`, `127.0.0.1` ve varsa `SUNUCU_ALAN_ADI` için) ve volume içinde saklar. Bitimine 30 günden az kaldığında ya da `SUNUCU_ALAN_ADI` değiştiğinde açılışta yeniden üretilir; bu durumda parmak izi de değişir; anahtar yalnızca `sunucu` kullanıcısı tarafından okunur. Tarayıcı bu sertifikaya güvenmediği için bir **uyarı** gösterir. Sertifikanın SHA-256 parmak izi her açılışta `docker logs akademik-puan` çıktısında yazılır; uyarıyı geçmeden önce tarayıcıdaki parmak izini bununla karşılaştırın.
- **Kendi sertifikanızı kullanın.** Sertifika zincirini ve özel anahtarı salt okunur bağlayın; dosyalar konteynerdeki `sunucu` kullanıcısı (UID 10001) tarafından okunabilir olmalıdır. Anahtarı herkese okunur yapmayın; sahipliği verin:

  ```bash
  sudo chown 10001:10001 /yol/tls/privkey.pem && sudo chmod 600 /yol/tls/privkey.pem
  ```

  ```bash
  docker run -d --name akademik-puan -p 8443:8443 -p 8080:8080 \
    -v /yol/tls:/tls:ro \
    -e TLS_SERTIFIKA=/tls/fullchain.pem -e TLS_ANAHTAR=/tls/privkey.pem \
    -e ADMIN_EPOSTA=... -e ADMIN_SIFRE=... -e JWT_GIZLI=... \
    -v akademik-puan-veri:/var/lib/mysql akademik-puan
  ```

  İkisi birlikte verilmelidir. Sertifika yenilendiğinde konteyneri yeniden başlatın; süresi dolmuş ya da 30 günden kısa sürede dolacak bir sertifika açılışta uyarı olarak loglanır.
- **`SUNUCU_ALAN_ADI`**: sitenin dışarıdan görülen alan adı ya da IP'si (ör. `akademik.ornek.com`; IPv6 `2001:db8::1` ya da `[2001:db8::1]` biçiminde verilebilir). Üretilen sertifikaya eklenir ve HTTP→HTTPS yönlendirmesi Host başlığı yerine bu adı kullanır. Verilmezse yönlendirme gelen Host başlığına göre yapılır (geçerli ana bilgisayar adı değilse 400).
- **`HTTPS_DIS_PORT`**: dışarıya yayımladığınız HTTPS portu 8443'ten farklıysa (ör. `-p 18443:8443`) yönlendirmenin doğru adrese gitmesi için o portu verin. `443` verilirse adrese port eklenmez. Değer 1–65535 arasında bir tamsayı olmalıdır.
- En düşük TLS sürümü 1.2'dir; HTTPS yanıtları HSTS başlığı içerir.

### Ters vekil arkasında çalıştırma

Gerçek bir alan adıyla yayında en sağlıklı kurulum, konteynerin önüne bir ters vekil (nginx, Traefik vb.) koymaktır:

- Vekil konteynerin **`https://<konteyner>:8443`** adresine bağlanmalıdır. 8080 yalnızca HTTPS'e yönlendirir; vekili 8080'e bağlamak sonsuz yönlendirme döngüsü yaratır.
- Konteyner kendinden imzalı sertifika kullanıyorsa vekilde arka uç sertifika doğrulamasını bu sertifikaya güvenecek şekilde ayarlayın (ya da konteynere kendi sertifikanızı verin).
- `-e SUNUCU_ALAN_ADI=akademik.ornek.com -e HTTPS_DIS_PORT=443` verin.
- İstemci IP'si `X-Forwarded-For` ile iletildiği için **`GUVENILIR_VEKIL`** ayarlanmalıdır; aksi halde giriş deneme sınırları tüm kullanıcılar için vekilin IP'sine göre çalışır. Değer vekil sayısıdır (ör. `-e GUVENILIR_VEKIL=1`) ya da Express'in kabul ettiği bir ağ adıdır (`loopback`, `10.0.0.0/8` vb.). `true` güvenli olmadığı için reddedilir. **Vekil yokken asla ayarlamayın**: istemci başlığı sahteleyerek deneme sınırlarını aşabilir.

```nginx
location / {
    proxy_pass https://127.0.0.1:8443;
    proxy_ssl_verify off;            # kendinden imzalı arka uç sertifikası için
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
}
```

**Deneme sınırları ve istemci IP'si:** Docker Desktop'ta (ve Docker'ın userland-proxy'si devredeyken) konteyner tüm istemcileri aynı ağ geçidi IP'sinden geliyor görebilir. Bu durumda giriş sınırı (15 dakikada 10 hatalı deneme) herkes için ortak bir sayaç olur ve hatalı deneme yapan biri diğer adminleri de geçici olarak kilitleyebilir. Yayında konteyneri Linux üzerinde, önünde `GUVENILIR_VEKIL` ile tanıtılmış bir ters vekille çalıştırın. IPv6 istemciler /56 alt ağına göre gruplanır.

### Admin hesabı ve şifre

- `ADMIN_EPOSTA`/`ADMIN_SIFRE` ile admin hesabı yalnızca **ilk kurulumda, hesap yoksa** oluşturulur. Sonraki açılışlarda env şifreyi **ezmez**: panelden değiştirilen şifre ve eklenen adminler korunur, eski `ADMIN_SIFRE` geçersiz kalır. Şifre en az 12 karakter olmalı, harf ve rakam içermelidir; kurala uymayan ilk şifre yine yazılır ama uyarı verilir, panelden değiştirin.
- Şifreyi panelden (Hesabım) değiştirebilir, yeni admin ekleyebilirsiniz. Şifre değişince o adminin eski oturumları düşer.
- **Unutulan şifre:** konteyneri `-e ADMIN_SIFRE_SIFIRLA=1` ile (yeni `ADMIN_SIFRE` ile birlikte) **bir kez** yeniden oluşturun; hesabın şifresi env'deki değere sıfırlanır, hesap pasifse yeniden etkinleşir ve **yalnızca o adminin** oturumları düşer. Giriş yaptıktan sonra konteyneri bu değişken olmadan yeniden oluşturun. **`ADMIN_SIFRE_SIFIRLA=1` kalıcı bırakılırsa her açılışta şifre sıfırlanır ve o adminin oturumları düşer;** yalnızca bir kez kullanılıp kaldırılmalıdır.
- `ADMIN_EPOSTA` değişirse eski hesap silinmez, yeni hesap eklenir.

### MySQL 8.0'dan 8.4'e yükseltme

İmaj artık MySQL 8.4 tabanlıdır. Daha önce 8.0 imajıyla oluşturulmuş bir volume'ü yeni imajla açarsanız MySQL ilk açılışta veriyi **yerinde yükseltir**; bu işlem geri alınamaz (8.0'a dönülemez). Yükseltmeden önce volume'ün yedeğini alın (ör. `docker run --rm -v akademik-puan-veri:/v -v "$PWD":/yedek alpine tar czf /yedek/veri.tgz -C /v .`, konteyner durdurulmuşken). Mevcut kurulumlarda `uygulama` veritabanı kullanıcısı ve TLS sertifikası ilk açılışta otomatik oluşturulur.

## Geliştirme

Gereksinim: Node.js 20.19 veya üzeri (konteyner Node.js 24 LTS kullanır).

Geliştirme MySQL'i (`docker-compose.yml`) de 8.4'tür. Daha önce 8.0 ile oluşturulmuş geliştirme volume'ü ilk açılışta yerinde yükseltilir; 8.0'a geri dönülemez.

```bash
npm install
npm test
```

Örnek bir doçentlik hesabını çalıştırmak için:

```bash
npm run ornek -w @akademik-puan/hesaplama
```
