# Tek konteyner: MySQL 8 + API + derlenmiş arayüz.

# --- Derleme aşaması ---
FROM node:20-bookworm-slim AS derleme
WORKDIR /app
# Önce yalnızca paket manifestleri: bağımlılık katmanı kaynak değişince yeniden kurulmaz.
COPY package.json package-lock.json ./
COPY paketler/hesaplama/package.json paketler/hesaplama/
COPY sunucu/package.json sunucu/
COPY istemci/package.json istemci/
RUN npm ci --ignore-scripts
COPY . .
# prisma generate: binaryTargets native + rhel-openssl-3.0.x (çalışma aşaması Oracle Linux 9)
RUN npx prisma generate --schema sunucu/prisma/schema.prisma \
 && npm run build

# --- Çalışma aşaması ---
FROM mysql:8.0
COPY --from=node:20-bookworm-slim /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
# Prisma CLI çalışma zamanında `migrate deploy` için gerektiğinden node_modules tam korunur.
COPY --from=derleme /app/package.json /app/package-lock.json ./
COPY --from=derleme /app/node_modules ./node_modules
COPY --from=derleme /app/paketler ./paketler
COPY --from=derleme /app/sunucu ./sunucu
COPY --from=derleme /app/istemci/dist ./istemci/dist
COPY docker/baslat.sh /usr/local/bin/baslat.sh
RUN chmod +x /usr/local/bin/baslat.sh

ENV NODE_ENV=production
VOLUME /var/lib/mysql
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=120s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/saglik').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/baslat.sh"]
