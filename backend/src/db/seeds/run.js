import { loadConfig } from '../../config/env.js';
import { createLogger } from '../../utils/logger.js';
import { createDatabase } from '../connection.js';
import { runMigrations } from '../migrate.js';
import { seedDatabase, seedIfEmpty } from './seed.js';

/**
 * Command line entry point.
 *   npm run seed -w backend                 seed if the database is empty
 *   npm run seed:reset -w backend           wipe employees and reseed
 *   npm run seed -w backend -- --count=500  smaller dataset
 */
function parseArgs(args) {
  const countArg = args.find((arg) => arg.startsWith('--count='));
  const count = countArg ? Number(countArg.split('=')[1]) : undefined;

  if (count !== undefined && (!Number.isInteger(count) || count < 1)) {
    throw new Error('--count must be a positive whole number');
  }
  return { reset: args.includes('--reset'), count };
}

function main() {
  const config = loadConfig();
  const logger = createLogger(config.LOG_LEVEL);
  const { reset, count } = parseArgs(process.argv.slice(2));

  const db = createDatabase(config.DATABASE_PATH);

  try {
    runMigrations(db);

    const result = reset
      ? { seeded: true, ...seedDatabase(db, { count, reset: true }) }
      : seedIfEmpty(db, { count });

    if (result.seeded) {
      logger.info(result, 'Database seeded');
    } else {
      logger.info('Database already has employees; use --reset to reseed');
    }
  } finally {
    db.close();
  }
}

main();
