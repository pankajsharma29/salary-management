import {
  DEFAULT_OUTLIER_THRESHOLD_PERCENT,
  MIN_GROUP_SIZE,
  REPORTING_CURRENCY,
} from './insights.constants.js';
import {
  buildGroups,
  findOutliers,
  summariseGroups,
  summarisePayroll,
} from './insights.calculations.js';
import { createInsightsCache } from './insights.cache.js';

function matches(filters, item) {
  return (
    (!filters.country || item.countryCode === filters.country) &&
    (!filters.department || item.department === filters.department)
  );
}

/**
 * Orchestrates the insights: loads data, runs the pure calculations and
 * caches the results until the underlying data changes.
 *
 * @param {{ repository: ReturnType<
 *   typeof import('./insights.repository.js').createInsightsRepository>,
 *   cache?: ReturnType<typeof createInsightsCache> }} deps
 */
export function createInsightsService({
  repository,
  cache = createInsightsCache(),
}) {
  function loadFx() {
    return cache.getOrCompute('fx', () => {
      const rows = repository.getFxRates();
      const rateToUsd = Object.fromEntries(
        rows.map((row) => [row.currency, row.rateToUsd]),
      );
      const [first] = rows;

      return {
        base: REPORTING_CURRENCY,
        effectiveDate: first?.effectiveDate ?? null,
        rateToUsd,
      };
    });
  }

  // Shared by salary stats and outliers, so the data is read and grouped
  // once.
  function loadGroups() {
    return cache.getOrCompute('groups', () =>
      buildGroups(repository.getActiveEmployees()),
    );
  }

  return {
    getSummary() {
      return cache.getOrCompute('summary', () => {
        const fx = loadFx();

        return {
          ...summarisePayroll(repository.getPayrollGroups(), fx.rateToUsd),
          fx,
        };
      });
    },

    /**
     * @param {{ country?: string, department?: string }} filters
     */
    getSalaryStats(filters = {}) {
      const key = `stats|${filters.country ?? ''}|${filters.department ?? ''}`;

      return cache.getOrCompute(key, () => {
        const rows = summariseGroups(loadGroups())
          .filter((group) => matches(filters, group))
          .sort(
            (a, b) =>
              a.department.localeCompare(b.department) ||
              a.jobTitle.localeCompare(b.jobTitle) ||
              a.countryCode.localeCompare(b.countryCode),
          );

        return { data: rows, meta: { minGroupSize: MIN_GROUP_SIZE } };
      });
    },

    /**
     * @param {{ country?: string, department?: string,
     *           thresholdPercent?: number }} filters
     */
    getOutliers(filters = {}) {
      const thresholdPercent =
        filters.thresholdPercent ?? DEFAULT_OUTLIER_THRESHOLD_PERCENT;
      const key = [
        'outliers',
        filters.country ?? '',
        filters.department ?? '',
        thresholdPercent,
      ].join('|');

      return cache.getOrCompute(key, () => {
        const result = findOutliers(loadGroups(), thresholdPercent);

        // Medians always come from the whole group; filters only choose
        // which results are shown.
        return {
          data: result.outliers.filter((outlier) => matches(filters, outlier)),
          meta: {
            thresholdPercent,
            minGroupSize: MIN_GROUP_SIZE,
            groupsEvaluated: result.groupsEvaluated,
            insufficientData: result.insufficientData.filter(
              (group) =>
                !filters.country || group.countryCode === filters.country,
            ),
          },
        };
      });
    },

    /** Forget all cached results. Call after any employee or salary change. */
    invalidate() {
      cache.clear();
    },
  };
}
