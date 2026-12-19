import { median, percentChange } from '../../utils/math.js';
import { MIN_GROUP_SIZE } from './insights.constants.js';

/**
 * Pure functions: data in, numbers out. No database, no clock, no cache,
 * so every rule can be tested with a few hand-written rows.
 */

const PERCENT_DECIMALS = 10;

function roundToOneDecimal(value) {
  return Math.round(value * PERCENT_DECIMALS) / PERCENT_DECIMALS;
}

function mostCommon(values) {
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));

  // Highest count wins; on a tie the alphabetically first value wins.
  return [...counts.entries()].sort(
    ([nameA, countA], [nameB, countB]) =>
      countB - countA || nameA.localeCompare(nameB),
  )[0][0];
}

/**
 * Groups employees by job title and country, the unit that salaries are
 * compared within (ADR-5). Different countries use different currencies
 * and pay levels, so they are never mixed.
 *
 * @param {Array<{ jobTitle: string, department: string,
 *   countryCode: string, currency: string, salary: number }>} employees
 */
export function buildGroups(employees) {
  const groups = new Map();

  for (const employee of employees) {
    const key = `${employee.countryCode}|${employee.jobTitle}`;

    if (!groups.has(key)) {
      groups.set(key, {
        jobTitle: employee.jobTitle,
        countryCode: employee.countryCode,
        currency: employee.currency,
        employees: [],
      });
    }
    groups.get(key).employees.push(employee);
  }

  return [...groups.values()].map((group) => ({
    ...group,
    // A title is almost always in one department. If it is not, report the
    // most common one.
    department: mostCommon(group.employees.map((e) => e.department)),
    // Whole currency units, so the same number is shown everywhere.
    median: Math.round(median(group.employees.map((e) => e.salary))),
  }));
}

/**
 * Minimum, median and maximum salary of each group, in local currency.
 */
export function summariseGroups(groups) {
  return groups.map((group) => {
    const salaries = group.employees.map((e) => e.salary);

    return {
      jobTitle: group.jobTitle,
      department: group.department,
      countryCode: group.countryCode,
      currency: group.currency,
      headcount: salaries.length,
      min: Math.min(...salaries),
      median: group.median,
      max: Math.max(...salaries),
      hasEnoughData: salaries.length >= MIN_GROUP_SIZE,
    };
  });
}

/**
 * Employees paid more than thresholdPercent away from the median of their
 * own group. Groups below MIN_GROUP_SIZE are reported, not judged.
 *
 * The comparison uses whole numbers only (|salary - median| * 100 versus
 * threshold * median), so a salary exactly on the threshold is never
 * flagged because of floating point rounding.
 *
 * @returns {{ outliers: object[], insufficientData: object[],
 *             groupsEvaluated: number }}
 */
export function findOutliers(groups, thresholdPercent) {
  const outliers = [];
  const insufficientData = [];
  let groupsEvaluated = 0;

  for (const group of groups) {
    if (group.employees.length < MIN_GROUP_SIZE) {
      insufficientData.push({
        jobTitle: group.jobTitle,
        countryCode: group.countryCode,
        headcount: group.employees.length,
      });
      continue;
    }

    groupsEvaluated += 1;

    for (const employee of group.employees) {
      const distance = Math.abs(employee.salary - group.median);

      if (distance * 100 > thresholdPercent * group.median) {
        outliers.push({
          employeeId: employee.id,
          code: employee.code,
          name: employee.name,
          jobTitle: employee.jobTitle,
          department: employee.department,
          countryCode: employee.countryCode,
          currency: employee.currency,
          salary: employee.salary,
          groupMedian: group.median,
          groupSize: group.employees.length,
          deviationPercent: percentChange(group.median, employee.salary),
          direction: employee.salary > group.median ? 'above' : 'below',
        });
      }
    }
  }

  outliers.sort(
    (a, b) =>
      Math.abs(b.deviationPercent) - Math.abs(a.deviationPercent) ||
      a.employeeId - b.employeeId,
  );

  return { outliers, insufficientData, groupsEvaluated };
}

function lookupRate(rateToUsd, currency) {
  const rate = rateToUsd[currency];

  if (rate === undefined) {
    // A missing rate would silently produce wrong totals, so fail loudly.
    throw new Error(`No FX rate for currency ${currency}`);
  }
  return rate;
}

function shareOf(part, total) {
  return total === 0 ? 0 : roundToOneDecimal((part / total) * 100);
}

function addTo(map, key, base, headcount, usd) {
  const entry = map.get(key) ?? { ...base, headcount: 0, usd: 0 };
  entry.headcount += headcount;
  entry.usd += usd;
  map.set(key, entry);
}

/**
 * Headcount and payroll by country, by department and by both, with
 * payroll converted to USD. Amounts are summed unrounded and rounded once
 * at the end, so rounding errors do not pile up.
 *
 * @param {Array<{ countryCode: string, countryName: string,
 *   department: string, currency: string, headcount: number,
 *   totalSalary: number }>} payrollGroups one row per country and department
 * @param {Record<string, number>} rateToUsd
 */
export function summarisePayroll(payrollGroups, rateToUsd) {
  const countries = new Map();
  const departments = new Map();
  const cells = [];
  let headcount = 0;
  let totalUsd = 0;
  const localByCountry = new Map();

  for (const row of payrollGroups) {
    const usd = row.totalSalary * lookupRate(rateToUsd, row.currency);

    headcount += row.headcount;
    totalUsd += usd;

    addTo(
      countries,
      row.countryCode,
      {
        countryCode: row.countryCode,
        countryName: row.countryName,
        currency: row.currency,
      },
      row.headcount,
      usd,
    );
    addTo(
      departments,
      row.department,
      { department: row.department },
      row.headcount,
      usd,
    );
    localByCountry.set(
      row.countryCode,
      (localByCountry.get(row.countryCode) ?? 0) + row.totalSalary,
    );

    cells.push({
      countryCode: row.countryCode,
      department: row.department,
      currency: row.currency,
      headcount: row.headcount,
      payrollLocal: row.totalSalary,
      payrollUsd: Math.round(usd),
    });
  }

  const byPayroll = (a, b) => b.payrollUsd - a.payrollUsd;

  const byCountry = [...countries.values()]
    .map(({ usd, ...country }) => {
      const payrollLocal = localByCountry.get(country.countryCode);
      return {
        ...country,
        payrollLocal,
        payrollUsd: Math.round(usd),
        averageSalaryLocal: Math.round(payrollLocal / country.headcount),
        sharePercent: shareOf(usd, totalUsd),
      };
    })
    .sort(byPayroll);

  const byDepartment = [...departments.values()]
    .map(({ usd, ...department }) => ({
      ...department,
      payrollUsd: Math.round(usd),
      sharePercent: shareOf(usd, totalUsd),
    }))
    .sort(byPayroll);

  return {
    totals: { headcount, payrollUsd: Math.round(totalUsd) },
    byCountry,
    byDepartment,
    byCountryDepartment: cells.sort(byPayroll),
  };
}
