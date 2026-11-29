#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 Ramazan Eren Tepe
# Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
# Apache başlatıcı: ortam değişkenlerini doğrular, TLS sertifikasını hazırlar ve httpd'yi başlatır.
# httpd root olarak açılır (anahtarı root okur), işçi süreçler yetkisiz kullanıcıya düşer.
set -eu

TLS_DIZINI=/usr/local/apache2/tls

hata() { echo "HATA: $*" >&2; exit 1; }

# Root'un yazacağı/chmod edeceği yollar sembolik bağ olamaz (volume'e yazabilen biri root'u başka dosyaya yönlendirmesin).
sembolik_degil() {
  for yol in "$@"; do
    [ ! -L "$yol" ] || hata "$yol sembolik bağ olamaz"
  done
}

# IPv6 adresi (köşeli parantezsiz) geçerli mi? Onaltılık gruplar, en çok bir "::", isteğe bağlı IPv4 kuyruğu.
ipv6_gecerli() {
  printf '%s\n' "$1" | awk '
    function ipv4(s,  p, n, i) {
      n = split(s, p, ".")
      if (n != 4) return 0
      for (i = 1; i <= 4; i++) if (p[i] !~ /^[0-9]{1,3}$/ || p[i] + 0 > 255) return 0
      return 1
    }
    {
      s = $0
      if (s !~ /^[0-9A-Fa-f:.]+$/ || length(s) > 45 || s ~ /:::/) exit 1
      kopya = s; cift = gsub(/::/, "", kopya)
      if (cift > 1) exit 1
      if (s ~ /^:[^:]/ || s ~ /[^:]:$/) exit 1
      n = split(s, g, ":")
      sayi = 0
      for (i = 1; i <= n; i++) {
        if (g[i] == "") continue
        if (g[i] ~ /\./) { if (i != n || !ipv4(g[i])) exit 1; sayi += 2; continue }
        if (g[i] !~ /^[0-9A-Fa-f]{1,4}$/) exit 1
        sayi++
      }
      if (cift == 1 ? sayi > 7 : sayi != 8) exit 1
      exit 0
    }'
}

# --- Dış HTTPS portu: yönlendirmedeki port (443 ise eklenmez) ---
HTTPS_DIS_PORT=${HTTPS_DIS_PORT:-443}
case $HTTPS_DIS_PORT in
  ''|*[!0-9]*) hata "HTTPS_DIS_PORT 1-65535 arasında bir tamsayı olmalı." ;;
esac
# Baştaki sıfır sekizlik yorumlanabilir (0443, 08443); açıkça reddedilir.
case $HTTPS_DIS_PORT in
  0*) hata "HTTPS_DIS_PORT baştaki sıfırla başlayamaz (örn. 443, 8443)." ;;
esac
[ "${#HTTPS_DIS_PORT}" -le 5 ] && [ "$HTTPS_DIS_PORT" -ge 1 ] && [ "$HTTPS_DIS_PORT" -le 65535 ] \
  || hata "HTTPS_DIS_PORT 1-65535 arasında bir tamsayı olmalı."
HTTPS_DIS_PORT=$((HTTPS_DIS_PORT + 0))
if [ "$HTTPS_DIS_PORT" -eq 443 ]; then YONLENDIRME_PORT_EKI=""; else YONLENDIRME_PORT_EKI=":$HTTPS_DIS_PORT"; fi

# --- Sunucu alan adı: alan adı, IPv4 ya da IPv6 (köşeli parantezli veya parantezsiz); port içeremez ---
ALAN=${SUNUCU_ALAN_ADI:-}
YONLENDIRME_AD=""
SAN="DNS:localhost,IP:127.0.0.1"
if [ -n "$ALAN" ]; then
  case $ALAN in
    \[*\]) ALAN=${ALAN#\[}; ALAN=${ALAN%\]} ;;
  esac
  if [ "${#ALAN}" -gt 253 ]; then
    hata "SUNUCU_ALAN_ADI çok uzun."
  elif printf '%s\n' "$ALAN" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then
    for o in $(printf '%s\n' "$ALAN" | tr . ' '); do
      [ "$o" -le 255 ] || hata "SUNUCU_ALAN_ADI geçerli bir IPv4 değil."
    done
    YONLENDIRME_AD=$ALAN; SAN="$SAN,IP:$ALAN"
  elif case $ALAN in *:*) true ;; *) false ;; esac; then
    ipv6_gecerli "$ALAN" || hata "SUNUCU_ALAN_ADI geçerli bir IPv6 adresi değil (port içermemeli)."
    YONLENDIRME_AD="[$ALAN]"; SAN="$SAN,IP:$ALAN"
  elif printf '%s\n' "$ALAN" | grep -Eq '^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$'; then
    YONLENDIRME_AD=$ALAN
    [ "$ALAN" = localhost ] || SAN="$SAN,DNS:$ALAN"
  else
    hata "SUNUCU_ALAN_ADI geçerli bir alan adı ya da IP değil."
  fi
fi

# --- TLS sertifikası ---
if [ -n "${TLS_SERTIFIKA:-}" ] || [ -n "${TLS_ANAHTAR:-}" ]; then
  { [ -n "${TLS_SERTIFIKA:-}" ] && [ -n "${TLS_ANAHTAR:-}" ]; } || hata "TLS_SERTIFIKA ve TLS_ANAHTAR birlikte verilmeli."
  for d in "$TLS_SERTIFIKA" "$TLS_ANAHTAR"; do
    [ -f "$d" ] || hata "TLS dosyası bulunamadı: $d (dosyayı -v ile bağlayın)."
    [ -r "$d" ] || hata "TLS dosyası okunamıyor: $d (dosya izinlerini kontrol edin)."
  done
  openssl x509 -in "$TLS_SERTIFIKA" -noout >/dev/null 2>&1 || hata "TLS_SERTIFIKA geçerli bir PEM sertifikası değil."
  # Verilen sertifikaya dokunulmaz; yalnızca süresi dolduysa ya da dolmak üzereyse uyarılır.
  if ! openssl x509 -checkend 0 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "UYARI: TLS_SERTIFIKA süresi dolmuş; sertifikayı yenileyip konteyneri yeniden başlatın." >&2
  elif ! openssl x509 -checkend 2592000 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "UYARI: TLS_SERTIFIKA 30 günden kısa sürede dolacak; yenileyip konteyneri yeniden başlatın." >&2
  fi
  [ "$(openssl x509 -in "$TLS_SERTIFIKA" -noout -pubkey 2>/dev/null)" = "$(openssl pkey -in "$TLS_ANAHTAR" -pubout 2>/dev/null)" ] \
    || hata "TLS_ANAHTAR, TLS_SERTIFIKA ile eşleşmiyor (ya da okunamıyor)."
  echo "TLS: verilen sertifika kullanılıyor."
else
  TLS_SERTIFIKA=$TLS_DIZINI/sunucu.crt
  TLS_ANAHTAR=$TLS_DIZINI/sunucu.key
  IMZA="${ALAN:-localhost}|$SAN"
  sembolik_degil "$TLS_DIZINI"
  mkdir -p "$TLS_DIZINI"
  sembolik_degil "$TLS_SERTIFIKA" "$TLS_ANAHTAR" "$TLS_DIZINI/san"
  # Alan/SAN değiştiyse ya da sertifikanın bitimine 30 günden az kaldıysa (yeni parmak izi ile) yeniden üretilir.
  if [ ! -s "$TLS_SERTIFIKA" ] || [ ! -s "$TLS_ANAHTAR" ] || [ "$(cat "$TLS_DIZINI/san" 2>/dev/null)" != "$IMZA" ] \
    || ! openssl x509 -checkend 2592000 -noout -in "$TLS_SERTIFIKA" >/dev/null 2>&1; then
    echo "TLS: kendinden imzalı sertifika üretiliyor ($SAN)..."
    (
      umask 077
      openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=${ALAN:-localhost}" -addext "subjectAltName=$SAN" \
        -keyout "$TLS_ANAHTAR" -out "$TLS_SERTIFIKA" 2>/dev/null
      printf '%s' "$IMZA" > "$TLS_DIZINI/san"
    ) || hata "Sertifika üretilemedi."
  fi
  chmod 700 "$TLS_DIZINI"
  chmod 600 "$TLS_ANAHTAR" "$TLS_DIZINI/san"
  chmod 644 "$TLS_SERTIFIKA"
fi
echo "TLS sertifika SHA-256 parmak izi: $(openssl x509 -in "$TLS_SERTIFIKA" -noout -fingerprint -sha256 | cut -d= -f2)"

export TLS_SERTIFIKA TLS_ANAHTAR YONLENDIRME_AD YONLENDIRME_PORT_EKI
httpd -t >/dev/null 2>&1 || { httpd -t >&2 || true; hata "Apache yapılandırması geçersiz."; }
exec httpd-foreground
