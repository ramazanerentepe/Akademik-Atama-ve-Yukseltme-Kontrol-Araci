// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR

/**
 * @param {{ denetimler?: { db?: () => Promise<any>, redis?: () => Promise<any> } }} [bagimliliklar]
 */
export function saglikController({ denetimler = {} } = {}) {
  /** @param {(() => Promise<any>) | undefined} denetim */
  const yokla = async (denetim) => {
    if (!denetim) return 'kapali';
    try {
      await denetim();
      return 'ok';
    } catch {
      return 'hata';
    }
  };

  return {
    /**
     * Uygulamanın ayakta olduğunu söyler; veritabanına ve Redis'e bakmaz (kapsayıcı sağlık denetimi için).
     * @type {import('express').RequestHandler}
     */
    durum(req, res) {
      res.json({ durum: 'ok' });
    },

    /**
     * Bağımlılıkları yoklar. Veritabanı yanıt vermiyorsa 503; Redis yalnızca önbellek ve sayaç
     * deposu olduğundan kesintisi 200 ve `redis: 'hata'` olarak bildirilir (uygulama kısıtlı sürer).
     * Ayrıntı vermez: yalnızca ok/hata/kapali.
     * @type {import('express').RequestHandler}
     */
    async hazir(req, res) {
      const [db, redis] = await Promise.all([yokla(denetimler.db), yokla(denetimler.redis)]);
      const hazir = db !== 'hata';
      res.status(hazir ? 200 : 503).json({ durum: hazir ? 'ok' : 'hazir degil', db, redis });
    },
  };
}
