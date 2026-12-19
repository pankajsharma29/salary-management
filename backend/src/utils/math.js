const PERCENT_DECIMALS = 10;

/**
 * Middle value of a list. For an even count it is the average of the two
 * middle values. The input is not modified.
 *
 * @param {number[]} values at least one number
 * @returns {number}
 */
export function median(values) {
  if (values.length === 0) {
    throw new Error('Cannot take the median of an empty list');
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Percentage change from one salary to another, to one decimal place.
 *
 * @param {number | null | undefined} from
 * @param {number} to
 * @returns {number | null} null when there is nothing to compare with
 */
export function percentChange(from, to) {
  if (from === null || from === undefined) {
    return null;
  }
  const change = ((to - from) / from) * 100;
  return Math.round(change * PERCENT_DECIMALS) / PERCENT_DECIMALS;
}
