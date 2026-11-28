// @ts-check
import { asenkron } from '../utils/asenkron.js';

/** @param {{ kuralSetiService: ReturnType<typeof import('../services/kuralSetiService.js').kuralSetiService> }} bagimliliklar */
export function kuralSetiController({ kuralSetiService }) {
  return {
    oku: asenkron(async (req, res) => {
      res.json(await kuralSetiService.herkeseAcik());
    }),
  };
}
