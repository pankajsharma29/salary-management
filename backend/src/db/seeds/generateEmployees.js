import { COUNTRIES, FX_SNAPSHOT } from '../../config/countries.js';
import { addDays, addYears, wholeYearsBetween } from '../../utils/dates.js';
import { formatEmployeeCode } from '../../utils/employeeCode.js';
import { createRandom } from '../../utils/random.js';
import { COUNTRY_PROFILES } from './data/countryProfiles.js';
import { JOB_TITLES } from './data/jobTitles.js';
import { NAMES } from './data/names.js';

const MAX_TENURE_DAYS = 8 * 365;
const INACTIVE_RATE = 0.05;
const OUTLIER_RATE = 0.015;
const HIGH_OUTLIER_RANGE = [1.4, 1.7];
const LOW_OUTLIER_RANGE = [0.4, 0.6];
const REVIEW_PROBABILITY = 0.85;
const PROMOTION_SHARE = 0.15;
const APPRAISAL_HIKE_RANGE = [0.04, 0.12];
const PROMOTION_HIKE_RANGE = [0.12, 0.25];
const SEED_USER = 'seed';

const countryByCode = new Map(COUNTRIES.map((c) => [c.code, c]));

function roundToUnit(value, unit) {
  return Math.max(unit, Math.round(value / unit) * unit);
}

/**
 * Salary in local currency. The band is the average of two uniform draws,
 * which clusters salaries around the middle of the band. A small share of
 * employees is deliberately placed far outside the band so that outlier
 * detection has something to find.
 */
function generateSalary({ random, title, profile, currency }) {
  const usdBand = random.float(title.usdMin, title.usdMax);
  const usdBandSmoothed =
    (usdBand + random.float(title.usdMin, title.usdMax)) / 2;
  const rateToUsd = FX_SNAPSHOT.rateToUsd[currency];

  let localSalary = (usdBandSmoothed * profile.payMultiplier) / rateToUsd;

  if (random.chance(OUTLIER_RATE)) {
    const [low, high] = random.chance(0.5)
      ? HIGH_OUTLIER_RANGE
      : LOW_OUTLIER_RANGE;
    localSalary *= random.float(low, high);
  }

  return roundToUnit(localSalary, profile.roundingUnit);
}

/**
 * Builds a believable history by walking backwards from the current
 * salary: each yearly review (appraisal or promotion) is undone to find
 * the salary before it. The first row is the joining salary.
 */
function generateSalaryHistory({
  random,
  hireDate,
  referenceDate,
  currentSalary,
  currency,
  roundingUnit,
}) {
  const fullYears = wholeYearsBetween(hireDate, referenceDate);
  const reviews = [];

  for (let year = 1; year <= fullYears; year += 1) {
    if (!random.chance(REVIEW_PROBABILITY)) {
      continue;
    }
    const isPromotion = random.chance(PROMOTION_SHARE);
    const [minHike, maxHike] = isPromotion
      ? PROMOTION_HIKE_RANGE
      : APPRAISAL_HIKE_RANGE;

    reviews.push({
      effectiveDate: addYears(hireDate, year),
      reason: isPromotion ? 'promotion' : 'appraisal',
      hike: random.float(minHike, maxHike),
    });
  }

  // salaries[i] is the salary after i reviews; salaries[0] is the joining pay.
  const salaries = new Array(reviews.length + 1);
  salaries[reviews.length] = currentSalary;

  for (let i = reviews.length - 1; i >= 0; i -= 1) {
    const previous = roundToUnit(
      salaries[i + 1] / (1 + reviews[i].hike),
      roundingUnit,
    );
    // Guarantee every recorded change is a real change after rounding.
    salaries[i] = Math.max(
      roundingUnit,
      Math.min(previous, salaries[i + 1] - roundingUnit),
    );
  }

  const toRow = (oldSalary, newSalary, effectiveDate, reason) => ({
    oldSalary,
    newSalary,
    currency,
    effectiveDate,
    reason,
    changedBy: SEED_USER,
  });

  return [
    toRow(null, salaries[0], hireDate, 'joining'),
    ...reviews.map((review, i) =>
      toRow(salaries[i], salaries[i + 1], review.effectiveDate, review.reason),
    ),
  ];
}

function buildEmployee({ id, random, referenceDate }) {
  const profile = random.weightedPick(COUNTRY_PROFILES, (p) => p.weight);
  const title = random.weightedPick(JOB_TITLES, (t) => t.weight);
  const { currency } = countryByCode.get(profile.code);
  const pool = NAMES[profile.code];

  const firstName = random.pick(pool.first);
  const lastName = random.pick(pool.last);
  const hireDate = addDays(referenceDate, -random.int(0, MAX_TENURE_DAYS));
  const salary = generateSalary({ random, title, profile, currency });

  const employee = {
    id,
    code: formatEmployeeCode(id),
    name: `${firstName} ${lastName}`,
    // The id keeps emails unique when two people share a name.
    email: `${firstName}.${lastName}.${id}@acme.example`.toLowerCase(),
    jobTitle: title.title,
    department: title.department,
    countryCode: profile.code,
    hireDate,
    status: random.chance(INACTIVE_RATE) ? 'inactive' : 'active',
    salary,
    currency,
  };

  const history = generateSalaryHistory({
    random,
    hireDate,
    referenceDate,
    currentSalary: salary,
    currency,
    roundingUnit: profile.roundingUnit,
  });

  return { employee, history };
}

/**
 * Generates employees and their salary history in memory.
 * Pure and deterministic: the same options always give the same output.
 *
 * @param {{ count: number, seed: number, referenceDate: string }} options
 * @returns {Array<{ employee: object, history: object[] }>}
 */
export function generateEmployees({ count, seed, referenceDate }) {
  const random = createRandom(seed);

  return Array.from({ length: count }, (_, index) =>
    buildEmployee({ id: index + 1, random, referenceDate }),
  );
}
