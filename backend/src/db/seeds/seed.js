import { syncReferenceData } from '../referenceData.js';
import { generateEmployees } from './generateEmployees.js';

export const DEFAULT_EMPLOYEE_COUNT = 10000;
export const DEFAULT_SEED = 20261201;
// Fixed reference date so the output never depends on today's date.
export const DEFAULT_REFERENCE_DATE = '2026-12-01';

const INSERT_EMPLOYEE_SQL = `
  INSERT INTO employees
    (id, code, name, email, job_title, department, country_code,
     hire_date, status, salary, currency)
  VALUES
    (@id, @code, @name, @email, @jobTitle, @department, @countryCode,
     @hireDate, @status, @salary, @currency)
`;

const INSERT_HISTORY_SQL = `
  INSERT INTO salary_history
    (employee_id, old_salary, new_salary, currency, effective_date,
     reason, changed_by)
  VALUES
    (@employeeId, @oldSalary, @newSalary, @currency, @effectiveDate,
     @reason, @changedBy)
`;

/**
 * Fills the database with generated employees and salary history.
 * Everything is written in one transaction with prepared statements,
 * which is what keeps 10,000 employees fast.
 *
 * @param {import('better-sqlite3').Database} db
 * @param {{ count?: number, seed?: number, referenceDate?: string,
 *           reset?: boolean }} [options]
 * @returns {{ employees: number, historyRows: number, durationMs: number }}
 */
export function seedDatabase(db, options = {}) {
  const {
    count = DEFAULT_EMPLOYEE_COUNT,
    seed = DEFAULT_SEED,
    referenceDate = DEFAULT_REFERENCE_DATE,
    reset = false,
  } = options;

  const startedAt = performance.now();
  const generated = generateEmployees({ count, seed, referenceDate });

  const insertEmployee = db.prepare(INSERT_EMPLOYEE_SQL);
  const insertHistory = db.prepare(INSERT_HISTORY_SQL);
  let historyRows = 0;

  db.transaction(() => {
    syncReferenceData(db);

    if (reset) {
      // History first: it references employees.
      db.exec('DELETE FROM salary_history; DELETE FROM employees;');
    }

    for (const { employee, history } of generated) {
      insertEmployee.run(employee);
      for (const row of history) {
        insertHistory.run({ ...row, employeeId: employee.id });
        historyRows += 1;
      }
    }
  })();

  return {
    employees: generated.length,
    historyRows,
    durationMs: Math.round(performance.now() - startedAt),
  };
}

/**
 * Seeds only when there are no employees yet. Used on first boot.
 *
 * @returns {{ seeded: boolean, employees?: number, historyRows?: number,
 *             durationMs?: number }}
 */
export function seedIfEmpty(db, options) {
  const existing = db.prepare('SELECT COUNT(*) FROM employees').pluck().get();

  if (existing > 0) {
    return { seeded: false };
  }
  return { seeded: true, ...seedDatabase(db, options) };
}
