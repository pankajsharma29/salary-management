import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { createInsightsController } from './insights.controller.js';
import { createInsightsRepository } from './insights.repository.js';
import { outliersQuerySchema, statsQuerySchema } from './insights.schema.js';
import { createInsightsService } from './insights.service.js';

/**
 * @param {{ db: import('better-sqlite3').Database,
 *           cache?: ReturnType<
 *             typeof import('./insights.cache.js').createInsightsCache> }} deps
 *   The cache is passed in so that other modules can clear it.
 * @returns {import('express').Router}
 */
export function createInsightsRouter({ db, cache }) {
  const service = createInsightsService({
    repository: createInsightsRepository(db),
    cache,
  });
  const controller = createInsightsController(service);

  const router = Router();

  router.get('/summary', controller.summary);
  router.get(
    '/salary-stats',
    validate({ query: statsQuerySchema }),
    controller.salaryStats,
  );
  router.get(
    '/outliers',
    validate({ query: outliersQuerySchema }),
    controller.outliers,
  );

  return router;
}
