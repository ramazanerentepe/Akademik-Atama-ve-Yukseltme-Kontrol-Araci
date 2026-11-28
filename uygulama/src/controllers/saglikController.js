// @ts-check

/** Uygulamanın ayakta olduğunu söyler; veritabanına bakmaz (kapsayıcı sağlık denetimi için). */
export function saglikController() {
  return {
    /** @type {import('express').RequestHandler} */
    durum(req, res) {
      res.json({ durum: 'ok' });
    },
  };
}
