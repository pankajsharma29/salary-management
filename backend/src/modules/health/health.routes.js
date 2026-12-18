import { Router } from 'express';

/**
 * Liveness check used by the deploy platform and the UI.
 *
 * @returns {import('express').Router}
 */
export function createHealthRouter() {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return router;
}
