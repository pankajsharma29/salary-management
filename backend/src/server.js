import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createDatabase } from './db/connection.js';
import { runMigrations } from './db/migrate.js';
import { syncReferenceData } from './db/referenceData.js';
import { seedIfEmpty } from './db/seeds/seed.js';
import { createLogger } from './utils/logger.js';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);

const db = createDatabase(config.DATABASE_PATH);
runMigrations(db);
syncReferenceData(db);

if (config.SEED_ON_BOOT) {
  const result = seedIfEmpty(db);
  logger.info(result, 'Seed on boot finished');
}

const app = createApp({ logger, db });

const server = app.listen(config.PORT, () => {
  logger.info(`API listening on port ${config.PORT}`);
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
