/**
 * Seed-only settings per country.
 * weight:        share of the workforce
 * payMultiplier: pay level relative to the US band (US = 1)
 * roundingUnit:  salaries are rounded to this many currency units
 */
export const COUNTRY_PROFILES = [
  { code: 'IN', weight: 40, payMultiplier: 0.32, roundingUnit: 10000 },
  { code: 'US', weight: 25, payMultiplier: 1, roundingUnit: 1000 },
  { code: 'GB', weight: 15, payMultiplier: 0.78, roundingUnit: 1000 },
  { code: 'DE', weight: 20, payMultiplier: 0.82, roundingUnit: 1000 },
];
