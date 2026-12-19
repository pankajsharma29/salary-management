import { describe, expect, it } from 'vitest';
import {
  buildGroups,
  findOutliers,
  summariseGroups,
  summarisePayroll,
} from '../../src/modules/insights/insights.calculations.js';

function engineers(salaries, overrides = {}) {
  return salaries.map((salary, index) => ({
    id: index + 1,
    code: `EMP-${index + 1}`,
    name: `Person ${index + 1}`,
    jobTitle: 'Software Engineer',
    department: 'Engineering',
    countryCode: 'GB',
    currency: 'GBP',
    salary,
    ...overrides,
  }));
}

describe('buildGroups and summariseGroups', () => {
  it('reports headcount, min, median and max of a group', () => {
    const groups = buildGroups(engineers([50000, 60000, 70000, 80000, 90000]));

    expect(summariseGroups(groups)).toEqual([
      expect.objectContaining({
        headcount: 5,
        min: 50000,
        median: 70000,
        max: 90000,
        hasEnoughData: true,
      }),
    ]);
  });

  it('keeps the same title in different countries apart', () => {
    const employees = [
      ...engineers([60000, 62000]),
      ...engineers([2000000, 2200000], { countryCode: 'IN', currency: 'INR' }),
    ];

    const stats = summariseGroups(buildGroups(employees));

    expect(stats.map((group) => group.countryCode).sort()).toEqual([
      'GB',
      'IN',
    ]);
  });

  it('rounds an even-count median to a whole number', () => {
    const groups = buildGroups(engineers([50001, 50002]));

    expect(groups[0].median).toBe(50002);
  });

  it('marks groups below the minimum size', () => {
    const groups = buildGroups(engineers([50000, 60000, 70000, 80000]));

    expect(summariseGroups(groups)[0].hasEnoughData).toBe(false);
  });

  it('uses the most common department when a title spans several', () => {
    const employees = [
      ...engineers([1, 2, 3], { department: 'Sales' }),
      ...engineers([4], { department: 'HR' }),
    ];

    expect(buildGroups(employees)[0].department).toBe('Sales');
  });
});

describe('findOutliers', () => {
  const salaries = [40000, 95000, 98000, 100000, 102000, 105000, 200000];

  it('flags salaries far above and below the median', () => {
    const { outliers } = findOutliers(buildGroups(engineers(salaries)), 30);

    expect(outliers.map((o) => o.salary)).toEqual([200000, 40000]);
  });

  it('describes each outlier against its group', () => {
    const { outliers } = findOutliers(buildGroups(engineers(salaries)), 30);

    expect(outliers[0]).toMatchObject({
      groupMedian: 100000,
      groupSize: 7,
      deviationPercent: 100,
      direction: 'above',
    });
    expect(outliers[1]).toMatchObject({
      deviationPercent: -60,
      direction: 'below',
    });
  });

  it('orders outliers by how far they are from the median', () => {
    const { outliers } = findOutliers(buildGroups(engineers(salaries)), 30);
    const distances = outliers.map((o) => Math.abs(o.deviationPercent));

    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });

  it('does not flag a salary exactly on the threshold', () => {
    const group = engineers([70000, 100000, 100000, 100000, 130000]);

    const { outliers } = findOutliers(buildGroups(group), 30);

    expect(outliers).toEqual([]);
  });

  it('flags a salary just past the threshold', () => {
    const group = engineers([69000, 100000, 100000, 100000, 131000]);

    const { outliers } = findOutliers(buildGroups(group), 30);

    expect(outliers.map((o) => o.salary).sort()).toEqual([131000, 69000]);
  });

  it('flags more people when the threshold is lowered', () => {
    const groups = buildGroups(engineers(salaries));

    expect(findOutliers(groups, 30).outliers).toHaveLength(2);
    expect(findOutliers(groups, 4).outliers).toHaveLength(4);
  });

  it('evaluates a group of exactly the minimum size', () => {
    const group = engineers([10000, 100000, 100000, 100000, 100000]);

    const result = findOutliers(buildGroups(group), 30);

    expect(result.groupsEvaluated).toBe(1);
    expect(result.outliers).toHaveLength(1);
  });

  it('reports small groups instead of judging them', () => {
    const group = engineers([10000, 100000, 100000, 100000]);

    const result = findOutliers(buildGroups(group), 30);

    expect(result.outliers).toEqual([]);
    expect(result.insufficientData).toEqual([
      { jobTitle: 'Software Engineer', countryCode: 'GB', headcount: 4 },
    ]);
  });

  it('judges each country against its own median', () => {
    const employees = [
      ...engineers([60000, 62000, 64000, 66000, 68000]),
      ...engineers([2000000, 2100000, 2200000, 2300000, 2400000], {
        countryCode: 'IN',
        currency: 'INR',
      }),
    ];

    const { outliers } = findOutliers(buildGroups(employees), 30);

    expect(outliers).toEqual([]);
  });
});

describe('summarisePayroll', () => {
  const rateToUsd = { USD: 1, INR: 0.01, GBP: 1.25 };

  const groups = [
    {
      countryCode: 'IN',
      countryName: 'India',
      department: 'Engineering',
      currency: 'INR',
      headcount: 2,
      totalSalary: 3000000,
    },
    {
      countryCode: 'IN',
      countryName: 'India',
      department: 'Sales',
      currency: 'INR',
      headcount: 1,
      totalSalary: 1000000,
    },
    {
      countryCode: 'GB',
      countryName: 'United Kingdom',
      department: 'Engineering',
      currency: 'GBP',
      headcount: 1,
      totalSalary: 80000,
    },
  ];

  const summary = summarisePayroll(groups, rateToUsd);

  it('converts to USD and totals everything', () => {
    // India 4,000,000 * 0.01 = 40,000; UK 80,000 * 1.25 = 100,000
    expect(summary.totals).toEqual({ headcount: 4, payrollUsd: 140000 });
  });

  it('breaks payroll down by country, largest first', () => {
    expect(summary.byCountry.map((c) => c.countryCode)).toEqual(['GB', 'IN']);
    expect(summary.byCountry[1]).toMatchObject({
      headcount: 3,
      payrollLocal: 4000000,
      payrollUsd: 40000,
      averageSalaryLocal: 1333333,
    });
  });

  it('breaks payroll down by department', () => {
    expect(summary.byDepartment).toEqual([
      expect.objectContaining({
        department: 'Engineering',
        headcount: 3,
        payrollUsd: 130000,
      }),
      expect.objectContaining({
        department: 'Sales',
        headcount: 1,
        payrollUsd: 10000,
      }),
    ]);
  });

  it('gives shares that add up to about 100 percent', () => {
    const total = summary.byCountry.reduce((sum, c) => sum + c.sharePercent, 0);

    expect(summary.byCountry[0].sharePercent).toBe(71.4);
    expect(Math.round(total)).toBe(100);
  });

  it('keeps local and USD amounts for each country and department', () => {
    expect(summary.byCountryDepartment).toContainEqual({
      countryCode: 'IN',
      department: 'Engineering',
      currency: 'INR',
      headcount: 2,
      payrollLocal: 3000000,
      payrollUsd: 30000,
    });
  });

  it('fails loudly when a currency has no FX rate', () => {
    expect(() => summarisePayroll(groups, { USD: 1 })).toThrow(
      /No FX rate for currency INR/,
    );
  });

  it('handles no employees', () => {
    expect(summarisePayroll([], rateToUsd).totals).toEqual({
      headcount: 0,
      payrollUsd: 0,
    });
  });
});
