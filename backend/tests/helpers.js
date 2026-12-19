import pino from 'pino';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

/**
 * App with logging silenced, so test output stays readable.
 */
export function createTestApp() {
  return createApp({ logger: pino({ level: 'silent' }) });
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
