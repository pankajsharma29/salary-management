import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import {
  createErrorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';
import { createEmployeesRouter } from './modules/employees/employees.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';

/**
 * Builds the Express app. It is separate from server.js so tests can use
 * it without opening a network port.
 *
 * @param {{ logger: import('pino').Logger,
 *           db: import('better-sqlite3').Database }} deps
 * @returns {import('express').Express}
 */
export function createApp({ logger, db }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger }));

  app.use('/api/health', createHealthRouter());
  app.use('/api/employees', createEmployeesRouter({ db }));

  app.use('/api', notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
