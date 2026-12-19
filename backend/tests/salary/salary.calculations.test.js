import { describe, expect, it } from 'vitest';
import { withPercentChange } from '../../src/modules/salary/salary.calculations.js';

describe('withPercentChange', () => {
  it('adds changePercent and keeps the other fields', () => {
    const row = { oldSalary: 100, newSalary: 120, reason: 'appraisal' };

    expect(withPercentChange(row)).toEqual({ ...row, changePercent: 20 });
  });

  it('gives null for the joining row', () => {
    const row = { oldSalary: null, newSalary: 120, reason: 'joining' };

    expect(withPercentChange(row).changePercent).toBeNull();
  });
});
