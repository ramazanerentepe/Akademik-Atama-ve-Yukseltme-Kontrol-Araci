// @ts-check

/**
 * Ortam değişkenlerinden sunucu ayarlarını okur.
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ port: number, databaseUrl: string, jwtGizli: string, jwtSure: string, statikKlasor: string | null }}
 */
export function ayarlariOku(env = process.env) {
  if (!env.JWT_GIZLI) {
    throw new Error('JWT_GIZLI tanımlı değil');
  }
  return {
    port: Number(env.SUNUCU_PORT) || 3001,
    databaseUrl: env.DATABASE_URL ?? '',
    jwtGizli: env.JWT_GIZLI,
    jwtSure: env.JWT_SURE || '8h',
    statikKlasor: env.STATIK_KLASOR || null,
  };
}
