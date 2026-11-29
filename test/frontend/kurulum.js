// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { afterEach, beforeEach, vi } from 'vitest';

// Sayfa betikleri içe aktarılınca kendiliğinden başlamaz; testler baslat()'ı kendileri çağırır.
globalThis.OTOMATIK_BASLATMA_KAPALI = true;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
