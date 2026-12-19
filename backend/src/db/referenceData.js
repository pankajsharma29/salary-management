import { COUNTRIES, FX_SNAPSHOT } from '../config/countries.js';

/**
 * Writes countries and FX rates from config into the database.
 * Safe to run on every startup: existing rows are updated, not duplicated.
 *
 * @param {import('better-sqlite3').Database} db
 */
export function syncReferenceData(db) {
  const upsertCountry = db.prepare(`
    INSERT INTO countries (code, name, currency, locale)
    VALUES (@code, @name, @currency, @locale)
    ON CONFLICT (code) DO UPDATE SET
      name = excluded.name,
      currency = excluded.currency,
      locale = excluded.locale
  `);

  const upsertRate = db.prepare(`
    INSERT INTO fx_rates (currency, rate_to_usd, effective_date)
    VALUES (@currency, @rateToUsd, @effectiveDate)
    ON CONFLICT (currency) DO UPDATE SET
      rate_to_usd = excluded.rate_to_usd,
      effective_date = excluded.effective_date
  `);

  db.transaction(() => {
    COUNTRIES.forEach((country) => upsertCountry.run(country));

    Object.entries(FX_SNAPSHOT.rateToUsd).forEach(([currency, rateToUsd]) =>
      upsertRate.run({
        currency,
        rateToUsd,
        effectiveDate: FX_SNAPSHOT.effectiveDate,
      }),
    );
  })();
}
