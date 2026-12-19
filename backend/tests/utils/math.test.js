import { describe, expect, it } from 'vitest';
import { median, percentChange } from '../../src/utils/math.js';

describe('median', () => {
  it('returns the middle value for an odd count', () => {
    expect(median([30, 10, 20])).toBe(20);
  });

  it('averages the two middle values for an even count', () => {
    expect(median([10, 20, 30, 40])).toBe(25);
  });

  it('works for a single value', () => {
    expect(median([42])).toBe(42);
  });

  it('is not distorted by one very large value', () => {
    expect(median([100, 110, 120, 130, 9000])).toBe(120);
  });

  it('does not modify the input', () => {
    const values = [3, 1, 2];

    median(values);

    expect(values).toEqual([3, 1, 2]);
  });

  it('refuses an empty list', () => {
    expect(() => median([])).toThrow(/empty/);
  });
});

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

  it('returns null when there is no previous value', () => {
    expect(percentChange(null, 500000)).toBeNull();
  });
});
