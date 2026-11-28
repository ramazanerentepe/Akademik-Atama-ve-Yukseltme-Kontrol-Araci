// @ts-check

/**
 * Async denetleyiciyi sarar; fırlatılan hata Express hata yakalayıcısına gider.
 * @param {(req: any, res: import('express').Response) => Promise<any>} is
 * @returns {import('express').RequestHandler}
 */
export const asenkron = (is) => async (req, res, next) => {
  try {
    await is(req, res);
  } catch (hata) {
    next(hata);
  }
};
