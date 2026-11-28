import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const kok = fileURLToPath(new URL('.', import.meta.url));

// Kendi yapılandırması olmayan eski çalışma alanı (sunucu) bu dosyayı devralır; onun için eski ayar korunur.
const koktenMi = resolve(process.cwd()) === resolve(kok);

export default defineConfig({
  test: koktenMi
    ? {
        projects: [
          {
            test: {
              name: 'hesaplama',
              environment: 'node',
              include: ['test/hesaplama/**/*.test.js'],
            },
          },
          {
            test: {
              name: 'frontend',
              environment: 'jsdom',
              include: ['test/frontend/**/*.test.js'],
              setupFiles: ['test/frontend/kurulum.js'],
              testTimeout: 15000,
            },
          },
        ],
      }
    : {
        environment: 'node',
        include: ['test/**/*.test.js'],
      },
});
