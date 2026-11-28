// @ts-check
import { asenkron } from '../utils/asenkron.js';

/** @param {{ kuralSetiService: ReturnType<typeof import('../services/kuralSetiService.js').kuralSetiService> }} bagimliliklar */
export function kuralSetiController({ kuralSetiService }) {
  return {
    oku: asenkron(async (req, res) => {
      const { json, onbellek } = await kuralSetiService.herkeseAcikOnbellekli();
      // Yalnızca bilgi: yanıtın Redis'ten mi veritabanından mı geldiğini gösterir.
      res.set('X-Onbellek', onbellek);
      res.json(json);
    }),
  };
}
