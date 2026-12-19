import pino from 'pino';
import { createApp } from '../src/app.js';
import { COUNTRIES } from '../src/config/countries.js';
import { createDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { syncReferenceData } from '../src/db/referenceData.js';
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

const CURRENCY_BY_COUNTRY = Object.fromEntries(
  COUNTRIES.map((country) => [country.code, country.currency]),
);

/**
 * Empty database plus exactly the employees given, for tests where the
 * numbers must be known in advance.
 *
 * @param {Array<{ jobTitle: string, department: string, countryCode: string,
 *   salary: number, status?: string, name?: string }>} specs
 */
export function createDatabaseWith(specs) {
  const db = createTestDatabase();
  syncReferenceData(db);

  const insert = db.prepare(`
    INSERT INTO employees
      (id, code, name, email, job_title, department, country_code,
       hire_date, status, salary, currency)
    VALUES
      (@id, @code, @name, @email, @jobTitle, @department, @countryCode,
       '2024-01-01', @status, @salary, @currency)
  `);

  specs.forEach((spec, index) => {
    const id = index + 1;
    insert.run({
      id,
      code: `EMP-${String(id).padStart(5, '0')}`,
      name: spec.name ?? `Person ${id}`,
      email: `person${id}@acme.example`,
      status: 'active',
      currency: CURRENCY_BY_COUNTRY[spec.countryCode],
      ...spec,
    });
  });

  return db;
}

/** n employees with the same title, department and country. */
export function peopleWith(count, base, salaries) {
  return Array.from({ length: count }, (_, i) => ({
    ...base,
    salary: salaries[i],
  }));
}
