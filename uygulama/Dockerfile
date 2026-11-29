# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 Ramazan Eren Tepe
# Build context kök dizindir: docker build -f uygulama/Dockerfile .
# (compose: build: { context: ., dockerfile: uygulama/Dockerfile })
FROM node:24.22.3-alpine

WORKDIR /app/uygulama

# Hesaplama motoru frontend ile paylaşılır; src içinden göreli yolla (../../../frontend) çözülür.
# /app altında package.json olmadığından motor dosyaları ES modülü olarak okunsun diye eklenir.
RUN echo '{"type":"module"}' > /app/package.json

COPY uygulama/package.json uygulama/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY uygulama/src ./src
COPY frontend/js/hesaplama /app/frontend/js/hesaplama

ENV NODE_ENV=production
EXPOSE 8000

USER node

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.UYGULAMA_PORT || process.env.PORT || 8000) + '/api/saglik').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
