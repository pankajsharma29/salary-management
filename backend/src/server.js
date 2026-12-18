import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createLogger } from './utils/logger.js';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);
const app = createApp({ logger });

const server = app.listen(config.PORT, () => {
  logger.info(`API listening on port ${config.PORT}`);
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
