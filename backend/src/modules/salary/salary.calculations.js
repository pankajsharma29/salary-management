import { percentChange } from '../../utils/math.js';

/**
 * Adds the percentage change to a history row.
 */
export function withPercentChange(row) {
  return { ...row, changePercent: percentChange(row.oldSalary, row.newSalary) };
}
