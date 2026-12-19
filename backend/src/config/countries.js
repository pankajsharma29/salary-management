/**
 * Countries ACME operates in. Adding a country means adding one entry here
 * (plus its seed profile in db/seeds/data/countryProfiles.js).
 */
export const COUNTRIES = [
  { code: 'IN', name: 'India', currency: 'INR', locale: 'en-IN' },
  { code: 'US', name: 'United States', currency: 'USD', locale: 'en-US' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', locale: 'en-GB' },
  { code: 'DE', name: 'Germany', currency: 'EUR', locale: 'de-DE' },
];

/**
 * Static FX snapshot used only for org-wide totals in USD.
 * Illustrative rates, not live market data (see ADR-4).
 * rateToUsd is the value of one unit of the currency in USD.
 */
export const FX_SNAPSHOT = {
  effectiveDate: '2026-12-01',
  rateToUsd: {
    USD: 1,
    INR: 0.012,
    GBP: 1.27,
    EUR: 1.08,
  },
};
