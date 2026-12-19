import pino from 'pino';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedDatabase } from '../src/db/seeds/seed.js';

/**
 * App with logging silenced, so test output stays readable.
 * Pass a database to test against specific data, and a clock to fix
 * "today" so date rules are deterministic.
 */
export function createTestApp({ db = createTestDatabase(), clock } = {}) {
  return createApp({ logger: pino({ level: 'silent' }), db, clock });
}

/**
 * Fresh in-memory database with the schema applied.
 * Each test gets its own, so tests cannot affect each other.
 */
export function createTestDatabase() {
  const db = createDatabase(':memory:');
  runMigrations(db);
  return db;
}

/**
 * In-memory database filled with a small, deterministic dataset.
 */
export function createSeededTestDatabase(count = 200) {
  const db = createTestDatabase();
  seedDatabase(db, { count });
  return db;
}
