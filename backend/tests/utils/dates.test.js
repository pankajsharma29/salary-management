import { describe, expect, it } from 'vitest';
import { addDays, addYears, wholeYearsBetween } from '../../src/utils/dates.js';

describe('addDays', () => {
  it('moves forward and backward across month boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('addYears', () => {
  it('adds whole years', () => {
    expect(addYears('2020-06-15', 3)).toBe('2023-06-15');
  });
});

describe('wholeYearsBetween', () => {
  it('counts completed years only', () => {
    expect(wholeYearsBetween('2020-06-15', '2023-06-14')).toBe(2);
    expect(wholeYearsBetween('2020-06-15', '2023-06-15')).toBe(3);
  });

  it('returns 0 within the first year', () => {
    expect(wholeYearsBetween('2026-03-01', '2026-11-30')).toBe(0);
  });
});
