import { describe, expect, it } from 'vitest';
import { generateEmployees } from '../../src/db/seeds/generateEmployees.js';

const OPTIONS = { count: 300, seed: 1, referenceDate: '2026-12-01' };

describe('generateEmployees', () => {
  const generated = generateEmployees(OPTIONS);

  it('generates the requested number of employees', () => {
    expect(generated).toHaveLength(300);
  });

  it('is deterministic for the same options', () => {
    expect(generateEmployees(OPTIONS)).toEqual(generated);
  });

  it('changes when the seed changes', () => {
    const other = generateEmployees({ ...OPTIONS, seed: 2 });

    expect(other).not.toEqual(generated);
  });

  it('gives every employee a unique code and email', () => {
    const codes = new Set(generated.map(({ employee }) => employee.code));
    const emails = new Set(generated.map(({ employee }) => employee.email));

    expect(codes.size).toBe(300);
    expect(emails.size).toBe(300);
  });

  it('pays each employee in their country currency', () => {
    const currencyByCountry = { IN: 'INR', US: 'USD', GB: 'GBP', DE: 'EUR' };

    generated.forEach(({ employee }) => {
      expect(employee.currency).toBe(currencyByCountry[employee.countryCode]);
    });
  });

  it('uses positive whole-number salaries', () => {
    generated.forEach(({ employee }) => {
      expect(Number.isInteger(employee.salary)).toBe(true);
      expect(employee.salary).toBeGreaterThan(0);
    });
  });
});

describe('generated salary history', () => {
  const generated = generateEmployees(OPTIONS);

  it('starts with a joining row on the hire date', () => {
    generated.forEach(({ employee, history }) => {
      expect(history[0]).toMatchObject({
        oldSalary: null,
        reason: 'joining',
        effectiveDate: employee.hireDate,
      });
    });
  });

  it('ends at the current salary', () => {
    generated.forEach(({ employee, history }) => {
      expect(history.at(-1).newSalary).toBe(employee.salary);
    });
  });

  it('chains each change from the previous salary', () => {
    generated.forEach(({ history }) => {
      history.slice(1).forEach((row, index) => {
        expect(row.oldSalary).toBe(history[index].newSalary);
        expect(row.newSalary).not.toBe(row.oldSalary);
      });
    });
  });

  it('keeps change dates in order and not in the future', () => {
    generated.forEach(({ history }) => {
      const dates = history.map((row) => row.effectiveDate);

      expect(dates).toEqual([...dates].sort());
      expect(dates.at(-1) <= OPTIONS.referenceDate).toBe(true);
    });
  });
});
