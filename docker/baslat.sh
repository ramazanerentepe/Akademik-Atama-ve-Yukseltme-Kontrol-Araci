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

SIFRE_KODLU=$(node -p "encodeURIComponent(process.env.MYSQL_ROOT_PASSWORD)")
export DATABASE_URL="mysql://root:${SIFRE_KODLU}@127.0.0.1:3306/akademik_puan"
cd /app/sunucu

echo "Migration uygulanıyor..."
calistir node ../node_modules/prisma/build/index.js migrate deploy || hata "Migration başarısız."

SAYI=$(MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h 127.0.0.1 -uroot -N -B akademik_puan -e 'SELECT COUNT(*) FROM faaliyet_turleri') \
  || hata "faaliyet_turleri sayısı okunamadı; seed çalıştırılmadı."
[[ $SAYI =~ ^[0-9]+$ ]] || hata "faaliyet_turleri sayısı beklenmeyen bir değer: '$SAYI'."
if [ "$SAYI" -eq 0 ]; then
  echo "İlk kurulum: seed yükleniyor..."
  calistir node prisma/seed.js || hata "Seed başarısız."
else
  echo "Seed atlandı: veritabanı dolu ($SAYI faaliyet türü)."
fi

echo "Admin hesabı uygulanıyor..."
calistir node prisma/adminGuncelle.js || hata "Admin hesabı uygulanamadı."

cd /app
SUNUCU_PORT=8080 STATIK_KLASOR=/app/istemci/dist node sunucu/src/sunucu.js &
NODE_PID=$!
KOD=0
wait "$NODE_PID" || KOD=$?
NODE_PID=""
echo "Sunucu sonlandı (kod $KOD)."
exit "$KOD"
