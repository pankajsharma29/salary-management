import { beforeEach, describe, expect, it } from 'vitest';
import { createSalaryService } from '../../src/modules/salary/salary.service.js';

const TODAY = new Date('2026-12-19T10:00:00Z');

const employee = {
  id: 1,
  salary: 100000,
  currency: 'GBP',
  status: 'active',
};

const validChange = {
  newSalary: 110000,
  effectiveDate: '2026-12-01',
  reason: 'appraisal',
};

function createFakeSalaryRepository({ latestDate = '2025-12-01', row } = {}) {
  const recorded = [];

  return {
    recorded,
    getHistory: () => [
      {
        id: 2,
        oldSalary: 100000,
        newSalary: 110000,
        reason: 'appraisal',
      },
      { id: 1, oldSalary: null, newSalary: 100000, reason: 'joining' },
    ],
    getLatestEffectiveDate: () => latestDate,
    recordChange(change) {
      recorded.push(change);
      return row === undefined ? { id: 2, ...change } : row;
    },
  };
}

function setup({
  employeeOverrides = {},
  repositoryOptions,
  onDataChanged,
} = {}) {
  const current = { ...employee, ...employeeOverrides };
  const salaryRepository = createFakeSalaryRepository(repositoryOptions);
  const employeeRepository = {
    findById: (id) => (id === current.id ? current : undefined),
  };
  const service = createSalaryService({
    salaryRepository,
    employeeRepository,
    clock: () => TODAY,
    onDataChanged,
  });
  return { service, salaryRepository };
}

function fieldsOf(error) {
  return error.details.map((detail) => detail.field);
}

function catchError(action) {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('changeSalary', () => {
  let context;

  beforeEach(() => {
    context = setup();
  });

  it('records the old salary and currency from the employee', () => {
    context.service.changeSalary(1, validChange, 'hr@acme.example');

    expect(context.salaryRepository.recorded[0]).toMatchObject({
      employeeId: 1,
      oldSalary: 100000,
      newSalary: 110000,
      currency: 'GBP',
      reason: 'appraisal',
      changedBy: 'hr@acme.example',
    });
  });

  it('returns the change with its percentage', () => {
    const { change } = context.service.changeSalary(1, validChange);

    expect(change.changePercent).toBe(10);
  });

  it('throws NotFoundError for an unknown employee', () => {
    expect(() => context.service.changeSalary(99, validChange)).toThrow(
      /not found/,
    );
  });

  it('refuses a change for an inactive employee', () => {
    const { service } = setup({ employeeOverrides: { status: 'inactive' } });

    expect(() => service.changeSalary(1, validChange)).toThrow(/inactive/);
  });

  it('refuses a salary equal to the current one', () => {
    const error = catchError(() =>
      context.service.changeSalary(1, { ...validChange, newSalary: 100000 }),
    );

    expect(fieldsOf(error)).toEqual(['newSalary']);
  });

  it('refuses an effective date in the future', () => {
    const error = catchError(() =>
      context.service.changeSalary(1, {
        ...validChange,
        effectiveDate: '2026-12-25',
      }),
    );

    expect(fieldsOf(error)).toEqual(['effectiveDate']);
  });

  it('allows tomorrow, to tolerate time zone differences', () => {
    expect(() =>
      context.service.changeSalary(1, {
        ...validChange,
        effectiveDate: '2026-12-20',
      }),
    ).not.toThrow();
  });

  it('refuses a date before the previous change', () => {
    const error = catchError(() =>
      context.service.changeSalary(1, {
        ...validChange,
        effectiveDate: '2025-11-30',
      }),
    );

    expect(error.details[0].message).toMatch(/2025-12-01/);
  });

  it('allows the same date as the previous change', () => {
    expect(() =>
      context.service.changeSalary(1, {
        ...validChange,
        effectiveDate: '2025-12-01',
        reason: 'correction',
      }),
    ).not.toThrow();
  });

  it('reports a conflict when the stored salary changed meanwhile', () => {
    const { service } = setup({ repositoryOptions: { row: null } });

    expect(() => service.changeSalary(1, validChange)).toThrow(
      /changed by someone else/,
    );
  });
});

describe('getHistory', () => {
  it('adds the percentage change to every row', () => {
    const { service } = setup();

    const history = service.getHistory(1);

    expect(history.map((row) => row.changePercent)).toEqual([10, null]);
  });

  it('throws NotFoundError for an unknown employee', () => {
    const { service } = setup();

    expect(() => service.getHistory(99)).toThrow(/not found/);
  });
});

describe('onDataChanged', () => {
  it('runs after a successful change', () => {
    let calls = 0;
    const { service } = setup({
      onDataChanged: () => {
        calls += 1;
      },
    });

    service.changeSalary(1, validChange);

    expect(calls).toBe(1);
  });

  it('does not run when the change is refused', () => {
    let calls = 0;
    const { service } = setup({
      repositoryOptions: { row: null },
      onDataChanged: () => {
        calls += 1;
      },
    });

    expect(() => service.changeSalary(1, validChange)).toThrow();

    expect(calls).toBe(0);
  });
});
