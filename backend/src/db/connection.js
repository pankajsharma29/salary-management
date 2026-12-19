import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const IN_MEMORY = ':memory:';

/**
 * Opens a SQLite database with production-friendly settings.
 *
 * @param {string} filename path to the database file, or ':memory:'
 * @returns {import('better-sqlite3').Database}
 */
export function createDatabase(filename) {
  const isFile = filename !== IN_MEMORY;

  if (isFile) {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);

  if (isFile) {
    // WAL lets reads continue while a write is in progress.
    db.pragma('journal_mode = WAL');
  }
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');

  return db;
}
