import { beforeEach, describe, expect, it } from 'vitest';
import { createInsightsService } from '../../src/modules/insights/insights.service.js';

const employee = (id, jobTitle, salary, overrides = {}) => ({
  id,
  code: `EMP-${id}`,
  name: `Person ${id}`,
  jobTitle,
  department: 'Engineering',
  countryCode: 'GB',
  currency: 'GBP',
  salary,
  ...overrides,
});

function createFakeRepository() {
  const calls = { employees: 0, payroll: 0, fx: 0 };
  const engineers = [60000, 62000, 64000, 66000, 68000].map((salary, i) =>
    employee(i + 1, 'Software Engineer', salary),
  );
  const sales = [40000, 41000].map((salary, i) =>
    employee(i + 10, 'Sales Executive', salary, { department: 'Sales' }),
  );

  return {
    calls,
    getActiveEmployees() {
      calls.employees += 1;
      return [...engineers, ...sales];
    },
    getPayrollGroups() {
      calls.payroll += 1;
      return [
        {
          countryCode: 'GB',
          countryName: 'United Kingdom',
          department: 'Engineering',
          currency: 'GBP',
          headcount: 5,
          totalSalary: 320000,
        },
      ];
    },
    getFxRates() {
      calls.fx += 1;
      return [
        { currency: 'GBP', rateToUsd: 1.25, effectiveDate: '2026-12-01' },
        { currency: 'USD', rateToUsd: 1, effectiveDate: '2026-12-01' },
      ];
    },
  };
}

describe('insights service', () => {
  let repository;
  let service;

  beforeEach(() => {
    repository = createFakeRepository();
    service = createInsightsService({ repository });
  });

  it('includes the FX rate date in the summary', () => {
    const summary = service.getSummary();

    expect(summary.fx).toMatchObject({
      base: 'USD',
      effectiveDate: '2026-12-01',
    });
    expect(summary.totals.payrollUsd).toBe(400000);
  });

  it('reads the database once for repeated requests', () => {
    service.getSummary();
    service.getSummary();
    service.getSalaryStats();
    service.getSalaryStats();

    expect(repository.calls.payroll).toBe(1);
    expect(repository.calls.employees).toBe(1);
  });

  it('shares one read of the employees between stats and outliers', () => {
    service.getSalaryStats();
    service.getOutliers();

    expect(repository.calls.employees).toBe(1);
  });

  it('recomputes after invalidate', () => {
    service.getSummary();

    service.invalidate();
    service.getSummary();

    expect(repository.calls.payroll).toBe(2);
  });

  it('filters stats by country and department', () => {
    expect(
      service
        .getSalaryStats({ department: 'Sales' })
        .data.map((g) => g.jobTitle),
    ).toEqual(['Sales Executive']);
    expect(service.getSalaryStats({ country: 'IN' }).data).toEqual([]);
  });

  it('uses 30 percent as the default outlier threshold', () => {
    expect(service.getOutliers().meta.thresholdPercent).toBe(30);
  });

  it('lists small groups as insufficient data', () => {
    const { meta } = service.getOutliers();

    expect(meta.insufficientData).toEqual([
      { jobTitle: 'Sales Executive', countryCode: 'GB', headcount: 2 },
    ]);
  });

  it('keeps results for different thresholds apart', () => {
    const strict = service.getOutliers({ thresholdPercent: 5 });
    const lenient = service.getOutliers({ thresholdPercent: 30 });

    expect(strict.data.length).toBeGreaterThan(lenient.data.length);
  });
});
