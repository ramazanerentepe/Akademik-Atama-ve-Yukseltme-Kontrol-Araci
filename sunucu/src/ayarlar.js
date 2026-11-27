// @ts-check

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
 * Ortam değişkenlerinden sunucu ayarlarını okur.
 * @param {Record<string, string | undefined>} [env]
 * @returns {{
 *   port: number, databaseUrl: string, jwtGizli: string, jwtSure: string, statikKlasor: string | null,
 *   nodeEnv: string, https: boolean, tlsSertifika: string | null, tlsAnahtar: string | null,
 *   httpsPort: number, httpPort: number, guvenilirVekil: string | number | boolean | null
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
  const tlsSertifika = env.TLS_SERTIFIKA || null;
  const tlsAnahtar = env.TLS_ANAHTAR || null;
  if (Boolean(tlsSertifika) !== Boolean(tlsAnahtar)) {
    throw new Error('TLS_SERTIFIKA ve TLS_ANAHTAR birlikte verilmeli');
  }
  const vekil = env.GUVENILIR_VEKIL;
  return {
    port: Number(env.SUNUCU_PORT) || 3001,
    databaseUrl: env.DATABASE_URL ?? '',
    jwtGizli: env.JWT_GIZLI,
    jwtSure: env.JWT_SURE || '8h',
    statikKlasor: env.STATIK_KLASOR || null,
    nodeEnv,
    https: env.HTTPS === '1' || Boolean(tlsSertifika && tlsAnahtar),
    tlsSertifika,
    tlsAnahtar,
    httpsPort: Number(env.HTTPS_PORT) || 8443,
    httpPort: Number(env.HTTP_PORT) || 8080,
    guvenilirVekil: vekilCoz(vekil),
  };
}
