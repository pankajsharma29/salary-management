/**
 * Read-only SQL for insights. Only active employees are counted: people who
 * have left no longer belong in "how do we pay people today".
 *
 * @param {import('better-sqlite3').Database} db
 */
export function createInsightsRepository(db) {
  const payrollGroups = db.prepare(`
    SELECT
      e.country_code AS countryCode,
      c.name         AS countryName,
      e.department   AS department,
      e.currency     AS currency,
      COUNT(*)       AS headcount,
      SUM(e.salary)  AS totalSalary
    FROM employees e
    JOIN countries c ON c.code = e.country_code
    WHERE e.status = 'active'
    GROUP BY e.country_code, e.department, e.currency
  `);

  const activeEmployees = db.prepare(`
    SELECT
      id,
      code,
      name,
      job_title    AS jobTitle,
      department,
      country_code AS countryCode,
      currency,
      salary
    FROM employees
    WHERE status = 'active'
  `);

  const fxRates = db.prepare(
    'SELECT currency, rate_to_usd AS rateToUsd, effective_date AS effectiveDate FROM fx_rates',
  );

  return {
    getPayrollGroups: () => payrollGroups.all(),
    getActiveEmployees: () => activeEmployees.all(),
    getFxRates: () => fxRates.all(),
  };
}
