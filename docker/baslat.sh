#!/bin/bash
# Konteyner başlatıcı: MySQL'i başlatır, migration + (gerekirse) seed uygular, API'yi sunar.
set -euo pipefail

hata() { echo "HATA: $*" >&2; exit 1; }

for ad in ADMIN_EPOSTA ADMIN_SIFRE JWT_GIZLI; do
  [ -n "${!ad:-}" ] || hata "$ad ortam değişkeni tanımlı değil (docker run -e $ad=... ile verin)."
done

KOK_SIFRE_DOSYASI=/var/lib/mysql/.kok-sifre
if [ -z "${MYSQL_ROOT_PASSWORD:-}" ]; then
  if [ -s "$KOK_SIFRE_DOSYASI" ]; then
    MYSQL_ROOT_PASSWORD=$(cat "$KOK_SIFRE_DOSYASI")
  else
    MYSQL_ROOT_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -d '/+=\n')
    umask 077
    printf '%s' "$MYSQL_ROOT_PASSWORD" > "$KOK_SIFRE_DOSYASI"
  fi
fi
export MYSQL_ROOT_PASSWORD
export MYSQL_DATABASE=akademik_puan

echo "MySQL başlatılıyor..."
docker-entrypoint.sh mysqld --character-set-server=utf8mb4 --collation-server=utf8mb4_turkish_ci &
MYSQL_PID=$!

MYSQL_KAPAT() { mysqladmin -h 127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" shutdown 2>/dev/null || true; wait "$MYSQL_PID" 2>/dev/null || true; }

hazir=0
for _ in $(seq 1 120); do
  if ! kill -0 "$MYSQL_PID" 2>/dev/null; then hata "MySQL beklenmedik şekilde kapandı."; fi
  if mysqladmin -h 127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" ping --silent 2>/dev/null; then hazir=1; break; fi
  sleep 1
done
[ "$hazir" = 1 ] || { MYSQL_KAPAT; hata "MySQL 120 saniye içinde hazır olmadı."; }
echo "MySQL hazır."

export DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:3306/akademik_puan"
cd /app/sunucu

echo "Migration uygulanıyor..."
node ../node_modules/prisma/build/index.js migrate deploy

SAYI=$(mysql -h 127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B akademik_puan -e 'SELECT COUNT(*) FROM faaliyet_turleri' 2>/dev/null || echo 0)
if [ "${SAYI:-0}" = "0" ]; then
  echo "İlk kurulum: seed yükleniyor..."
  node prisma/seed.js
else
  echo "Seed atlandı: veritabanı dolu ($SAYI faaliyet türü)."
fi

cd /app
SUNUCU_PORT=8080 STATIK_KLASOR=/app/istemci/dist node sunucu/src/sunucu.js &
NODE_PID=$!

kapat() {
  echo "Kapatma sinyali alındı, durduruluyor..."
  kill -TERM "$NODE_PID" 2>/dev/null || true
  wait "$NODE_PID" 2>/dev/null || true
  MYSQL_KAPAT
  echo "MySQL düzgün kapatıldı."
  exit 0
}
trap kapat SIGTERM SIGINT

# Node beklenmedik şekilde çıkarsa MySQL'i de kapat.
set +e
wait "$NODE_PID"
KOD=$?
set -e
echo "Sunucu sonlandı (kod $KOD)."
MYSQL_KAPAT
exit "$KOD"
