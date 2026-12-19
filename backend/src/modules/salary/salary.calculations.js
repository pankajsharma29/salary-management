const PERCENT_DECIMALS = 10;

/**
 * Percentage change between two salaries, rounded to one decimal place.
 *
 * @param {number | null} oldSalary
 * @param {number} newSalary
 * @returns {number | null} null when there is no previous salary
 */
export function percentChange(oldSalary, newSalary) {
  if (oldSalary === null || oldSalary === undefined) {
    return null;
  }
  const change = ((newSalary - oldSalary) / oldSalary) * 100;
  return Math.round(change * PERCENT_DECIMALS) / PERCENT_DECIMALS;
}

/**
 * Adds the percentage change to a history row.
 */
export function withPercentChange(row) {
  return { ...row, changePercent: percentChange(row.oldSalary, row.newSalary) };
}
