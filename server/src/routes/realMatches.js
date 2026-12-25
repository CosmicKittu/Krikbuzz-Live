import { Router } from 'express';

export function createRealMatchesRouter({ realMatches }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await realMatches.list());
    } catch (err) {
      next(err);
    }
  });

  return router;
}
