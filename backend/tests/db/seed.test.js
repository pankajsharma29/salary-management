import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EMPLOYEE_COUNT,
  seedDatabase,
  seedIfEmpty,
} from '../../src/db/seeds/seed.js';
import { createTestDatabase } from '../helpers.js';

function count(db, table) {
  return db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();
}

describe('seedDatabase', () => {
  it('seeds the default 10,000 employees', () => {
    const db = createTestDatabase();

    const result = seedDatabase(db);

    expect(DEFAULT_EMPLOYEE_COUNT).toBe(10000);
    expect(result.employees).toBe(10000);
    expect(count(db, 'employees')).toBe(10000);
  });

  it('writes reference data for all four countries', () => {
    const db = createTestDatabase();

    seedDatabase(db, { count: 10 });

    expect(count(db, 'countries')).toBe(4);
    expect(count(db, 'fx_rates')).toBe(4);
  });

  it('stores history that matches the current salary', () => {
    const db = createTestDatabase();
    seedDatabase(db, { count: 50 });

    const mismatches = db
      .prepare(
        `SELECT COUNT(*) FROM employees e
         WHERE e.salary != (
           SELECT new_salary FROM salary_history h
           WHERE h.employee_id = e.id
           ORDER BY h.effective_date DESC, h.id DESC LIMIT 1
         )`,
      )
      .pluck()
      .get();

    expect(mismatches).toBe(0);
  });

  it('reports how many history rows were written', () => {
    const db = createTestDatabase();

    const result = seedDatabase(db, { count: 50 });

    expect(result.historyRows).toBe(count(db, 'salary_history'));
  });

  it('replaces existing data when reset is true', () => {
    const db = createTestDatabase();
    seedDatabase(db, { count: 50 });

    seedDatabase(db, { count: 20, reset: true });

    expect(count(db, 'employees')).toBe(20);
  });
});

describe('seedIfEmpty', () => {
  it('seeds an empty database', () => {
    const db = createTestDatabase();

    const result = seedIfEmpty(db, { count: 10 });

    expect(result.seeded).toBe(true);
    expect(count(db, 'employees')).toBe(10);
  });

  it('does nothing when employees already exist', () => {
    const db = createTestDatabase();
    seedIfEmpty(db, { count: 10 });

    const result = seedIfEmpty(db, { count: 10 });

    expect(result).toEqual({ seeded: false });
    expect(count(db, 'employees')).toBe(10);
  });
});
