import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// API portu kök .env içindeki SUNUCU_PORT'tan okunur (sunucuyla aynı değişken); ortam değişkeni önceliklidir.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', '');
  const sunucuPortu = process.env.SUNUCU_PORT || env.SUNUCU_PORT || '3001';
  return {
    plugins: [react()],
    server: {
      proxy: { '/api': `http://localhost:${sunucuPortu}` },
    },
    test: {
      environment: 'jsdom',
      setupFiles: 'test/kurulum.js',
      testTimeout: 15000,
    },
  };
});
