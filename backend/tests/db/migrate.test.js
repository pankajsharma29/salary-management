import { describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/db/connection.js';
import { runMigrations } from '../../src/db/migrate.js';

function tableNames(db) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .pluck()
    .all();
}

describe('runMigrations', () => {
  it('creates the application tables', () => {
    const db = createDatabase(':memory:');

    runMigrations(db);

    expect(tableNames(db)).toEqual(
      expect.arrayContaining([
        'countries',
        'fx_rates',
        'employees',
        'salary_history',
      ]),
    );
  });

  it('applies migrations only once', () => {
    const db = createDatabase(':memory:');

    const first = runMigrations(db);
    const second = runMigrations(db);

    expect(first).toEqual(['001_init.sql']);
    expect(second).toEqual([]);
  });
});

describe('schema constraints', () => {
  function insertCountry(db) {
    db.prepare(
      `INSERT INTO countries (code, name, currency, locale)
       VALUES ('IN', 'India', 'INR', 'en-IN')`,
    ).run();
  }

  const validEmployee = {
    code: 'EMP-1',
    name: 'Asha Rao',
    email: 'asha@acme.example',
    country: 'IN',
    salary: 1500000,
  };

  function insertEmployee(db, overrides = {}) {
    const values = { ...validEmployee, ...overrides };
    return db
      .prepare(
        `INSERT INTO employees
           (code, name, email, job_title, department, country_code,
            hire_date, salary, currency)
         VALUES
           (@code, @name, @email, 'Engineer', 'Engineering', @country,
            '2024-01-01', @salary, 'INR')`,
      )
      .run(values);
  }

  it('rejects a salary of zero', () => {
    const db = createDatabase(':memory:');
    runMigrations(db);
    insertCountry(db);

    expect(() => insertEmployee(db, { salary: 0 })).toThrow(/CHECK/);
  });

  it('rejects an unknown country', () => {
    const db = createDatabase(':memory:');
    runMigrations(db);

    expect(() => insertEmployee(db, { country: 'ZZ' })).toThrow(/FOREIGN KEY/);
  });

  it('rejects a duplicate email', () => {
    const db = createDatabase(':memory:');
    runMigrations(db);
    insertCountry(db);
    insertEmployee(db);

    expect(() => insertEmployee(db, { code: 'EMP-2' })).toThrow(/UNIQUE/);
  });
});
