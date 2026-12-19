import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import {
  createErrorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';
import { createInsightsCache } from './modules/insights/insights.cache.js';
import { createInsightsRouter } from './modules/insights/insights.routes.js';
import { createEmployeesRouter } from './modules/employees/employees.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createSalaryRouter } from './modules/salary/salary.routes.js';

/**
 * Builds the Express app. It is separate from server.js so tests can use
 * it without opening a network port.
 *
 * @param {{ logger: import('pino').Logger,
 *           db: import('better-sqlite3').Database,
 *           clock?: () => Date }} deps
 * @returns {import('express').Express}
 */
export function createApp({ logger, db, clock }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger }));

  app.use('/api/health', createHealthRouter());

  // Any change to employees or salaries clears the cached insights.
  const insightsCache = createInsightsCache();
  const onDataChanged = () => insightsCache.clear();

  app.use('/api/employees', createEmployeesRouter({ db, onDataChanged }));
  app.use('/api/employees', createSalaryRouter({ db, clock, onDataChanged }));
  app.use('/api/insights', createInsightsRouter({ db, cache: insightsCache }));

  app.use('/api', notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
