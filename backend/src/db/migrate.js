import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIRECTORY = fileURLToPath(
  new URL('./migrations/', import.meta.url),
);

/**
 * Applies pending .sql migrations in filename order.
 * Each migration runs in its own transaction and is recorded, so running
 * this again is safe.
 *
 * @param {import('better-sqlite3').Database} db
 * @param {string} [directory]
 * @returns {string[]} names of the migrations applied in this run
 */
export function runMigrations(db, directory = DEFAULT_DIRECTORY) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const applied = new Set(
    db.prepare('SELECT name FROM schema_migrations').pluck().all(),
  );

  const pending = fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .filter((file) => !applied.has(file));

  const record = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');

  for (const file of pending) {
    const sql = fs.readFileSync(path.join(directory, file), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      record.run(file);
    })();
  }

  return pending;
}
