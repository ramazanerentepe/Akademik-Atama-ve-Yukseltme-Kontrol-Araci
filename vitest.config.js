// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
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
          name: 'ornekler',
          environment: 'jsdom',
          include: ['test/ornekler.test.js'],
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
  },
});
