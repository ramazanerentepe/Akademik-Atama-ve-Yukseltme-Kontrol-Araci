# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 Ramazan Eren Tepe
# Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
# Build context kök dizindir: docker build -f apache/Dockerfile .
# (compose: build: { context: ., dockerfile: apache/Dockerfile })
FROM httpd:2.4.71-alpine

# openssl: baslat.sh kendinden imzalı sertifikayı üretir ve süresini denetler.
# Modüller: TLS (ssl + oturum önbelleği), /api vekili (proxy + proxy_http), yönlendirme (rewrite).
# mod_headers, mod_mime, mod_dir ve mod_alias taban yapılandırmada zaten açıktır.
RUN apk add --no-cache openssl \
 && sed -i \
      -e 's|^#\(LoadModule ssl_module modules/mod_ssl.so\)|\1|' \
      -e 's|^#\(LoadModule socache_shmcb_module modules/mod_socache_shmcb.so\)|\1|' \
      -e 's|^#\(LoadModule proxy_module modules/mod_proxy.so\)|\1|' \
      -e 's|^#\(LoadModule proxy_http_module modules/mod_proxy_http.so\)|\1|' \
      -e 's|^#\(LoadModule rewrite_module modules/mod_rewrite.so\)|\1|' \
      conf/httpd.conf \
 && for m in ssl socache_shmcb proxy proxy_http rewrite headers; do \
      grep -q "^LoadModule ${m}_module " conf/httpd.conf || { echo "modül açılamadı: $m" >&2; exit 1; }; \
    done \
 && echo 'Include conf/extra/akademik-puan.conf' >> conf/httpd.conf \
 && rm -rf htdocs/* \
 && mkdir -p tls && chmod 700 tls

COPY apache/akademik-puan.conf conf/extra/akademik-puan.conf
COPY --chmod=0755 apache/baslat.sh /usr/local/bin/baslat.sh
# Üretimde statik site imajdaki kopyadan sunulur; geliştirmede compose ./frontend'i salt okunur bağlar.
COPY frontend/ htdocs/

EXPOSE 80 443

ENTRYPOINT ["/usr/local/bin/baslat.sh"]
