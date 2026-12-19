/**
 * Date helpers working on ISO date strings (YYYY-MM-DD) in UTC.
 * They never read the system clock, so results are deterministic.
 */

function parse(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`);
}

export function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  const date = parse(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function addYears(isoDate, years) {
  const date = parse(isoDate);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return toIsoDate(date);
}

/**
 * Number of completed years from start to end.
 */
export function wholeYearsBetween(startIso, endIso) {
  const start = parse(startIso);
  const end = parse(endIso);
  let years = end.getUTCFullYear() - start.getUTCFullYear();

  const hasHadAnniversary =
    end.getUTCMonth() > start.getUTCMonth() ||
    (end.getUTCMonth() === start.getUTCMonth() &&
      end.getUTCDate() >= start.getUTCDate());

  if (!hasHadAnniversary) {
    years -= 1;
  }
  return years;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * True only for real calendar dates in YYYY-MM-DD form.
 * "2026-02-30" has the right shape but is not a date, so it is rejected.
 */
export function isValidIsoDate(value) {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && toIsoDate(date) === value;
}
