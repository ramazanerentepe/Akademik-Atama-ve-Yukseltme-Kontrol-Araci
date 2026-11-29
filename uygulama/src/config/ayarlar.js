// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

const EPOSTA_BICIMI = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * GUVENILIR_VEKIL: 'false' kapalı, 'true' reddedilir (tüm X-Forwarded-For'a güvenmek olurdu),
 * sayı metni Number, diğer değerler (ör. 'loopback') metin kalır.
 * @param {string | undefined} vekil
 * @returns {string | number | boolean | null}
 */
function vekilCoz(vekil) {
  if (!vekil) return null;
  const kucuk = vekil.trim().toLowerCase();
  if (kucuk === 'true') {
    throw new Error('GUVENILIR_VEKIL=true güvenli değil; vekil sayısını (ör. 1) ya da IP/alt ağı verin');
  }
  if (kucuk === 'false') return false;
  return /^[0-9]+$/.test(vekil) ? Number(vekil) : vekil;
}

/**
 * Ortam değişkenlerinden uygulama ayarlarını okur. TLS ve yönlendirme Apache'dedir; burada yoktur.
 * @param {Record<string, string | undefined>} [env]
 * @returns {{
 *   port: number, jwtGizli: string, jwtSure: string, nodeEnv: string,
 *   guvenilirVekil: string | number | boolean | null,
 *   db: { host: string, port: number, adi: string, kullanici: string, sifre: string },
 *   redis: { host: string, port: number, sifre: string | undefined },
 *   admin: { eposta: string | undefined, sifre: string | undefined, sifirla: boolean }
 * }}
 */
export function ayarlariOku(env = process.env) {
  if (!env.JWT_GIZLI) {
    throw new Error('JWT_GIZLI tanımlı değil');
  }
  const nodeEnv = env.NODE_ENV || 'development';
  if (nodeEnv.toLowerCase() === 'production' && env.JWT_GIZLI.length < 32) {
    throw new Error('JWT_GIZLI üretimde en az 32 karakter olmalı');
  }
  if (!env.DB_KULLANICI) throw new Error('DB_KULLANICI tanımlı değil');
  if (!env.DB_SIFRE) throw new Error('DB_SIFRE tanımlı değil');
  const adminEposta = env.ADMIN_EPOSTA?.trim();
  if (adminEposta && !EPOSTA_BICIMI.test(adminEposta)) {
    throw new Error('ADMIN_EPOSTA geçerli bir e-posta adresi değil (örn. yonetici@ornek.com)');
  }
  return {
    port: Number(env.UYGULAMA_PORT) || Number(env.PORT) || 8000,
    jwtGizli: env.JWT_GIZLI,
    jwtSure: env.JWT_SURE || '8h',
    nodeEnv,
    guvenilirVekil: vekilCoz(env.GUVENILIR_VEKIL),
    db: {
      host: env.DB_HOST || '127.0.0.1',
      port: Number(env.DB_PORT) || 3306,
      adi: env.DB_ADI || 'akademik_puan',
      kullanici: env.DB_KULLANICI,
      sifre: env.DB_SIFRE,
    },
    redis: {
      host: env.REDIS_HOST || '127.0.0.1',
      port: Number(env.REDIS_PORT) || 6379,
      sifre: env.REDIS_SIFRE || undefined,
    },
    admin: {
      eposta: env.ADMIN_EPOSTA,
      sifre: env.ADMIN_SIFRE,
      sifirla: env.ADMIN_SIFRE_SIFIRLA === '1',
    },
  };
}

/**
 * Admin şifresini açılıştan sonra bellekte tutmamak için ortamdan ve ayarlar nesnesinden siler
 * (ADMIN_EPOSTA kalabilir). Şifre yalnızca admin başlatma adımında gerekir.
 * @param {ReturnType<typeof ayarlariOku>} ayarlar
 * @param {Record<string, string | undefined>} [env]
 */
export function adminSifresiniSil(ayarlar, env = process.env) {
  delete env.ADMIN_SIFRE;
  delete env.ADMIN_SIFRE_SIFIRLA;
  ayarlar.admin.sifre = undefined;
}

/**
 * Redis şifresi istemci oluşturulduktan sonra (istemci yeniden bağlanmak için kendi kopyasını tutar)
 * ortamdan ve ayarlar nesnesinden silinir.
 * @param {ReturnType<typeof ayarlariOku>} ayarlar
 * @param {Record<string, string | undefined>} [env]
 */
export function redisSifresiniSil(ayarlar, env = process.env) {
  delete env.REDIS_SIFRE;
  ayarlar.redis.sifre = undefined;
}
