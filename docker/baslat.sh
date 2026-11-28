#!/bin/bash
# Konteyner başlatıcı: MySQL'i başlatır, migration + (gerekirse) seed + admin hesabını uygular, API'yi sunar.
# Uzun adımlar arka planda çalışıp `wait` ile beklenir; böylece SIGTERM/SIGINT anında işlenir
# ve EXIT tuzağı MySQL'i her durumda düzgün kapatır.
set -euo pipefail

VERI=/var/lib/mysql
MYSQL_PID=""
NODE_PID=""
ISCI_PID=""

hata() { echo "HATA: $*" >&2; exit 1; }

# Uygulama süreçleri (Prisma betikleri ve API) root yerine bu sistem kullanıcısıyla çalışır.
KULLANICI=sunucu
TLS_DIZINI=$VERI/.tls
UYGULAMA_SIFRE_DOSYASI=$VERI/.uygulama-sifre

# Node süreçlerini yetkisiz kullanıcıyla ve MySQL kök parolası olmadan çalıştırır.
# `exec` kullanır: yalnızca arka plan alt kabuğunda (calistir ya da &) çağrılmalı; böylece sinyal doğrudan node sürecine gider.
# Çağıran ek olarak `-u DEGISKEN` ile başka değişkenleri de temizleyebilir.
yetkisiz() {
  HOME=/tmp exec gosu "$KULLANICI" env -u MYSQL_ROOT_PASSWORD "$@"
}

# Root'un yazacağı/chmod edeceği yollar sembolik bağ olamaz (volume'e yazabilen biri root'u başka dosyaya yönlendirmesin).
sembolik_degil() {
  local yol
  for yol in "$@"; do
    [ ! -L "$yol" ] || hata "$yol sembolik bağ olamaz"
  done
}

mysqld_pidleri() {
  local d
  for d in /proc/[0-9]*; do
    [ "$(cat "$d/comm" 2>/dev/null)" = mysqld ] && echo "${d#/proc/}"
  done
  return 0
}

temizle() {
  local kod=$?
  trap - EXIT TERM INT
  set +e
  if [ -n "$ISCI_PID" ]; then kill -TERM "$ISCI_PID" 2>/dev/null; wait "$ISCI_PID" 2>/dev/null; fi
  if [ -n "$NODE_PID" ]; then
    echo "Sunucu durduruluyor..."
    kill -TERM "$NODE_PID" 2>/dev/null; wait "$NODE_PID" 2>/dev/null
  fi
  if [ -n "$MYSQL_PID" ]; then
    echo "MySQL kapatılıyor..."
    MYSQL_PWD="${MYSQL_ROOT_PASSWORD:-}" mysqladmin -h 127.0.0.1 -uroot shutdown 2>/dev/null
    local i p adim=50 temiz=1
    # Hiç hazır olmamış (ilklendirme sürerken) MySQL'de veri yok; kısa bekleyip sonlandırmak yeter.
    [ -f "$TAMAM" ] || adim=4
    # Giriş betiği ve (ilklendirme sırasında TCP kapalı olduğundan) mysqld süreçleri sonlanana kadar TERM gönder.
    for i in $(seq 1 "$adim"); do
      [ -z "$(mysqld_pidleri)" ] && ! kill -0 "$MYSQL_PID" 2>/dev/null && break
      kill -TERM "$MYSQL_PID" 2>/dev/null
      for p in $(mysqld_pidleri); do kill -TERM "$p" 2>/dev/null; done
      sleep 0.5
    done
    for p in $(mysqld_pidleri) "$MYSQL_PID"; do
      kill -0 "$p" 2>/dev/null && { kill -KILL "$p" 2>/dev/null; temiz=0; }
    done
    wait "$MYSQL_PID" 2>/dev/null
    [ "$temiz" = 1 ] || echo "MySQL zorla sonlandırıldı (ilklendirme tamamlanmamıştı veya zaman aşımı)."
    [ "$temiz" = 1 ] && echo "MySQL düzgün kapatıldı."
  fi
  exit "$kod"
}
trap temizle EXIT
trap 'exit 0' TERM INT

# Alt süreci arka planda çalıştırıp bekler (sinyal gelirse tuzak hemen çalışır).
calistir() {
  "$@" &
  ISCI_PID=$!
  local k=0
  wait "$ISCI_PID" || k=$?
  ISCI_PID=""
  return "$k"
}

for ad in ADMIN_EPOSTA ADMIN_SIFRE JWT_GIZLI; do
  [ -n "${!ad:-}" ] || hata "$ad ortam değişkeni tanımlı değil (docker run -e $ad=... ile verin)."
done

KOK_SIFRE_DOSYASI=$VERI/.kok-sifre
BASLADI=$VERI/.kurulum-basladi
TAMAM=$VERI/.kurulum-tamam

# İlk ilklendirme yarıda kesildiyse (hiç kullanılmamış) veri dizinini temizle.
if [ -d "$VERI/mysql" ] && [ -f "$BASLADI" ] && [ ! -f "$TAMAM" ]; then
  echo "Yarım kalmış ilk kurulum temizleniyor..."
  find "$VERI" -mindepth 1 -maxdepth 1 ! -name .kok-sifre ! -name .kurulum-basladi -exec rm -rf {} +
fi

sembolik_degil "$KOK_SIFRE_DOSYASI" "$UYGULAMA_SIFRE_DOSYASI"
if [ -z "${MYSQL_ROOT_PASSWORD:-}" ]; then
  if [ -s "$KOK_SIFRE_DOSYASI" ]; then
    MYSQL_ROOT_PASSWORD=$(cat "$KOK_SIFRE_DOSYASI")
  elif [ -d "$VERI/mysql" ]; then
    hata "Veri dizininde mevcut bir MySQL var ama kök parolası bilinmiyor; MYSQL_ROOT_PASSWORD verin."
  else
    MYSQL_ROOT_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -d '/+=\n')
    (umask 077; printf '%s' "$MYSQL_ROOT_PASSWORD" > "$KOK_SIFRE_DOSYASI")
  fi
fi
export MYSQL_ROOT_PASSWORD
export MYSQL_DATABASE=akademik_puan
export MYSQL_ROOT_HOST=127.0.0.1  # sunucu yalnızca loopback dinler; localhost hesabı TCP 127.0.0.1 ile eşleşmez
[ -d "$VERI/mysql" ] || touch "$BASLADI"

echo "MySQL başlatılıyor..."
docker-entrypoint.sh mysqld --character-set-server=utf8mb4 --collation-server=utf8mb4_turkish_ci \
  --bind-address=127.0.0.1 --mysqlx=OFF &
MYSQL_PID=$!

hazir=0
for _ in $(seq 1 300); do
  kill -0 "$MYSQL_PID" 2>/dev/null || hata "MySQL beklenmedik şekilde kapandı."
  if MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin -h 127.0.0.1 -uroot ping --silent 2>/dev/null; then hazir=1; break; fi
  sleep 1 &
  wait $! || true
done
[ "$hazir" = 1 ] || hata "MySQL 300 saniye içinde hazır olmadı."
touch "$TAMAM"
echo "MySQL hazır."

# --- Uygulama veritabanı kullanıcısı: Prisma root yerine bu kullanıcıyla bağlanır ---
if [ -s "$UYGULAMA_SIFRE_DOSYASI" ] && [[ $(cat "$UYGULAMA_SIFRE_DOSYASI") =~ ^[A-Za-z0-9]{24,}$ ]]; then
  UYGULAMA_SIFRE=$(cat "$UYGULAMA_SIFRE_DOSYASI")
else
  UYGULAMA_SIFRE=$(head -c 512 /dev/urandom | tr -dc 'A-Za-z0-9' | head -c 32)
  [ "${#UYGULAMA_SIFRE}" -eq 32 ] || hata "Uygulama veritabanı parolası üretilemedi."
  (umask 077; printf '%s' "$UYGULAMA_SIFRE" > "$UYGULAMA_SIFRE_DOSYASI")
fi
# Parola komut satırında görünmesin diye SQL stdin'den gider; parola yalnızca harf-rakamdır (tırnak güvenli).
MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h 127.0.0.1 -uroot <<SQL || hata "Uygulama veritabanı kullanıcısı hazırlanamadı."
CREATE USER IF NOT EXISTS 'uygulama'@'127.0.0.1' IDENTIFIED BY '${UYGULAMA_SIFRE}';
ALTER USER 'uygulama'@'127.0.0.1' IDENTIFIED BY '${UYGULAMA_SIFRE}';
GRANT ALL PRIVILEGES ON akademik_puan.* TO 'uygulama'@'127.0.0.1';
SQL

SIFRE_KODLU=$(UYGULAMA_SIFRE="$UYGULAMA_SIFRE" node -p "encodeURIComponent(process.env.UYGULAMA_SIFRE)")
export DATABASE_URL="mysql://uygulama:${SIFRE_KODLU}@127.0.0.1:3306/akademik_puan"
unset UYGULAMA_SIFRE SIFRE_KODLU

# --- Ortam ve TLS sertifikası ---
export NODE_ENV=production
export HTTPS=1
export HTTPS_PORT=8443
export HTTP_PORT=8080
unset SUNUCU_PORT

if [ -n "${TLS_SERTIFIKA:-}" ] || [ -n "${TLS_ANAHTAR:-}" ]; then
  { [ -n "${TLS_SERTIFIKA:-}" ] && [ -n "${TLS_ANAHTAR:-}" ]; } || hata "TLS_SERTIFIKA ve TLS_ANAHTAR birlikte verilmeli."
  for d in "$TLS_SERTIFIKA" "$TLS_ANAHTAR"; do
    [ -f "$d" ] || hata "TLS dosyası bulunamadı: $d (dosyayı -v ile bağlayın)."
    gosu "$KULLANICI" test -r "$d" || hata "TLS dosyası '$KULLANICI' kullanıcısı tarafından okunamıyor: $d (dosya izinlerini kontrol edin)."
  done
  # Verilen sertifikaya dokunulmaz; yalnızca süresi dolduysa ya da dolmak üzereyse uyarılır.
  if ! openssl x509 -checkend 0 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "UYARI: TLS_SERTIFIKA süresi dolmuş (ya da okunamıyor); sertifikayı yenileyip konteyneri yeniden başlatın." >&2
  elif ! openssl x509 -checkend 2592000 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "UYARI: TLS_SERTIFIKA 30 günden kısa sürede dolacak; yenileyip konteyneri yeniden başlatın." >&2
  fi
  echo "TLS: verilen sertifika kullanılıyor."
else
  ALAN="${SUNUCU_ALAN_ADI:-localhost}"
  # IPv6 hem [2001:db8::1] hem 2001:db8::1 biçiminde verilebilir; sertifikada parantezsiz yazılır.
  [[ $ALAN =~ ^\[(.+)\]$ ]] && ALAN=${BASH_REMATCH[1]}
  SAN="DNS:localhost,IP:127.0.0.1"
  if [ "$ALAN" != localhost ]; then
    if [[ $ALAN =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || node -e "process.exit(require('node:net').isIPv6(process.argv[1]) ? 0 : 1)" "$ALAN"; then
      SAN="$SAN,IP:$ALAN"
    elif [[ $ALAN =~ ^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$ ]]; then
      SAN="$SAN,DNS:$ALAN"
    else
      hata "SUNUCU_ALAN_ADI geçerli bir alan adı ya da IP değil."
    fi
  fi
  TLS_SERTIFIKA=$TLS_DIZINI/sunucu.crt
  TLS_ANAHTAR=$TLS_DIZINI/sunucu.key
  # Dizin gizli (.tls): MySQL veri dizinindeki "tls" klasörünü veritabanı sanmasın.
  sembolik_degil "$TLS_DIZINI"
  mkdir -p "$TLS_DIZINI"
  sembolik_degil "$TLS_SERTIFIKA" "$TLS_ANAHTAR" "$TLS_DIZINI/san"
  # Alan/SAN değiştiyse ya da sertifikanın bitimine 30 günden az kaldıysa (yeni parmak izi ile) yeniden üretilir.
  if [ ! -s "$TLS_SERTIFIKA" ] || [ ! -s "$TLS_ANAHTAR" ] || [ "$(cat "$TLS_DIZINI/san" 2>/dev/null)" != "$ALAN|$SAN" ] \
    || ! openssl x509 -checkend 2592000 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "TLS: kendinden imzalı sertifika üretiliyor ($SAN)..."
    (
      umask 077
      openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=$ALAN" -addext "subjectAltName=$SAN" \
        -keyout "$TLS_ANAHTAR" -out "$TLS_SERTIFIKA" 2>/dev/null
      printf '%s' "$ALAN|$SAN" > "$TLS_DIZINI/san"
    ) || hata "Sertifika üretilemedi."
  fi
  chmod 700 "$TLS_DIZINI"
  chmod 600 "$TLS_ANAHTAR" "$TLS_DIZINI/san"
  chmod 644 "$TLS_SERTIFIKA"
  chown -hR "$KULLANICI" "$TLS_DIZINI"
  export TLS_SERTIFIKA TLS_ANAHTAR
fi
echo "TLS sertifika SHA-256 parmak izi: $(openssl x509 -in "$TLS_SERTIFIKA" -noout -fingerprint -sha256 | cut -d= -f2)"

cd /app/sunucu

echo "Migration uygulanıyor..."
calistir yetkisiz -u ADMIN_SIFRE -u ADMIN_SIFRE_SIFIRLA node ../node_modules/prisma/build/index.js migrate deploy || hata "Migration başarısız."

SEED_CALISTI=0
SAYI=$(MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h 127.0.0.1 -uroot -N -B akademik_puan -e 'SELECT COUNT(*) FROM faaliyet_turleri') \
  || hata "faaliyet_turleri sayısı okunamadı; seed çalıştırılmadı."
[[ $SAYI =~ ^[0-9]+$ ]] || hata "faaliyet_turleri sayısı beklenmeyen bir değer: '$SAYI'."
if [ "$SAYI" -eq 0 ]; then
  echo "İlk kurulum: seed yükleniyor..."
  calistir yetkisiz node prisma/seed.js || hata "Seed başarısız."
  SEED_CALISTI=1
else
  echo "Seed atlandı: veritabanı dolu ($SAYI faaliyet türü)."
fi

echo "Admin hesabı uygulanıyor..."
ADMIN_CIKTI=$(mktemp)
calistir yetkisiz node prisma/adminGuncelle.js > "$ADMIN_CIKTI" || { cat "$ADMIN_CIKTI"; hata "Admin hesabı uygulanamadı."; }
cat "$ADMIN_CIKTI"
# İlk kurulumda (seed bu açılışta çalıştıysa) ipucu gereksizdir.
if [ "$SEED_CALISTI" = 0 ] && grep -q 'mevcut' "$ADMIN_CIKTI"; then
  echo "Şifreyi unuttuysanız ADMIN_SIFRE_SIFIRLA=1 ile (yeni ADMIN_SIFRE ile birlikte) bir kez başlatın; yalnızca o adminin şifresi sıfırlanır."
fi
if grep -q 'sifirlandi' "$ADMIN_CIKTI"; then
  echo "UYARI: Admin şifresi sıfırlandı; yalnızca o adminin oturumları düştü (hesap pasifse yeniden etkinleştirildi). ADMIN_SIFRE_SIFIRLA=1 her açılışta şifreyi sıfırlar; bir sonraki başlatmada kaldırın."
fi
rm -f "$ADMIN_CIKTI"

cd /app
STATIK_KLASOR=/app/istemci/dist yetkisiz -u ADMIN_SIFRE -u ADMIN_SIFRE_SIFIRLA -u ADMIN_EPOSTA node sunucu/src/sunucu.js &
NODE_PID=$!
KOD=0
wait "$NODE_PID" || KOD=$?
NODE_PID=""
echo "Sunucu sonlandı (kod $KOD)."
exit "$KOD"
