import { describe, expect, it } from 'vitest';
import {
  percentChange,
  withPercentChange,
} from '../../src/modules/salary/salary.calculations.js';

describe('percentChange', () => {
  it('calculates an increase', () => {
    expect(percentChange(100000, 110000)).toBe(10);
  });

  it('calculates a decrease', () => {
    expect(percentChange(200000, 150000)).toBe(-25);
  });

  it('rounds to one decimal place', () => {
    expect(percentChange(300000, 310000)).toBe(3.3);
  });

  it('returns null when there is no previous salary', () => {
    expect(percentChange(null, 500000)).toBeNull();
  });
});

describe('withPercentChange', () => {
  it('adds changePercent and keeps the other fields', () => {
    const row = { oldSalary: 100, newSalary: 120, reason: 'appraisal' };

    expect(withPercentChange(row)).toEqual({ ...row, changePercent: 20 });
  });
});
