# Tek konteyner: MySQL 8.4 + API + derlenmiş arayüz.

# --- Derleme aşaması ---
FROM node:24.22.3-bookworm-slim AS derleme
WORKDIR /app
# Önce yalnızca paket manifestleri: bağımlılık katmanı kaynak değişince yeniden kurulmaz.
COPY package.json package-lock.json ./
COPY paketler/hesaplama/package.json paketler/hesaplama/
COPY sunucu/package.json sunucu/
COPY istemci/package.json istemci/
RUN npm ci --ignore-scripts
COPY . .
# Prisma CLI motorları (schema-engine) yalnızca derleme platformu için iner; çalışma aşaması Oracle Linux 9
# (rhel-openssl-3.0.x) olduğundan o hedef de imaja konur. Böylece konteyner açılışta internete çıkmaz.
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x,rhel-openssl-3.0.x
# prisma generate: binaryTargets native + rhel-openssl-3.0.x (çalışma aşaması Oracle Linux 9, mysql:8.4)
RUN npx prisma generate --schema sunucu/prisma/schema.prisma \
 && npm run build

# --- Çalışma aşaması ---
FROM mysql:8.4.13
COPY --from=node:24.22.3-bookworm-slim /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
# Prisma CLI çalışma zamanında `migrate deploy` için gerektiğinden node_modules tam korunur.
COPY --from=derleme /app/package.json /app/package-lock.json ./
COPY --from=derleme /app/node_modules ./node_modules
COPY --from=derleme /app/paketler ./paketler
COPY --from=derleme /app/sunucu ./sunucu
COPY --from=derleme /app/istemci/dist ./istemci/dist
COPY docker/baslat.sh /usr/local/bin/baslat.sh
# API, Prisma betikleri ve TLS dosyaları için yetkisiz sistem kullanıcısı (MySQL kullanıcısından ayrı).
# UID/GID sabittir (10001): kendi TLS anahtarınızı bağlarken host'ta aynı sahiplik verilebilsin.
RUN chmod +x /usr/local/bin/baslat.sh \
 && groupadd --gid 10001 sunucu \
 && useradd --no-create-home --shell /sbin/nologin --uid 10001 --gid 10001 sunucu

ENV NODE_ENV=production
VOLUME /var/lib/mysql
EXPOSE 8443 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=300s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/saglik').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/baslat.sh"]
