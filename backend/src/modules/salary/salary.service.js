import { addDays, toIsoDate } from '../../utils/dates.js';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors.js';
import { MAX_FUTURE_DAYS } from './salary.constants.js';
import { withPercentChange } from './salary.calculations.js';

const DEFAULT_ACTOR = 'system';

function fieldError(field, message) {
  return new ValidationError('Invalid salary change', [
    { location: 'body', field, message },
  ]);
}

/**
 * Rules for changing a salary. No SQL here.
 *
 * @param {{
 *   salaryRepository: ReturnType<
 *     typeof import('./salary.repository.js').createSalaryRepository>,
 *   employeeRepository: { findById: (id: number) => object | undefined },
 *   clock?: () => Date,
 *   onDataChanged?: () => void,
 * }} deps clock is injectable so tests never depend on today's date;
 *   onDataChanged runs after a successful change (cache refresh)
 */
export function createSalaryService({
  salaryRepository,
  employeeRepository,
  clock = () => new Date(),
  onDataChanged = () => {},
}) {
  function requireEmployee(id) {
    const employee = employeeRepository.findById(id);

    if (!employee) {
      throw new NotFoundError(`Employee ${id} not found`);
    }
    return employee;
  }

  function assertEffectiveDateAllowed(employeeId, effectiveDate) {
    const latestAllowed = addDays(toIsoDate(clock()), MAX_FUTURE_DAYS);

    if (effectiveDate > latestAllowed) {
      throw fieldError('effectiveDate', 'Cannot be in the future');
    }

    // History stays in order: a change cannot be dated before an earlier one.
    const latest = salaryRepository.getLatestEffectiveDate(employeeId);

    if (latest && effectiveDate < latest) {
      throw fieldError(
        'effectiveDate',
        `Must be on or after the last change (${latest})`,
      );
    }
  }

  return {
    /**
     * @returns {{ employee: object, change: object }}
     */
    changeSalary(employeeId, input, actor = DEFAULT_ACTOR) {
      const employee = requireEmployee(employeeId);

      if (employee.status !== 'active') {
        throw new ConflictError(
          'Salary cannot be changed for an inactive employee. Reactivate first.',
        );
      }
      if (input.newSalary === employee.salary) {
        throw fieldError('newSalary', 'Must differ from the current salary');
      }
      assertEffectiveDateAllowed(employeeId, input.effectiveDate);

      const row = salaryRepository.recordChange({
        employeeId,
        oldSalary: employee.salary,
        newSalary: input.newSalary,
        currency: employee.currency,
        effectiveDate: input.effectiveDate,
        reason: input.reason,
        changedBy: actor,
      });

      if (!row) {
        throw new ConflictError(
          'The salary was changed by someone else. Reload and try again.',
        );
      }

      onDataChanged();

      return {
        employee: employeeRepository.findById(employeeId),
        change: withPercentChange(row),
      };
    },

    /** Newest first, each row with its percentage change. */
    getHistory(employeeId) {
      requireEmployee(employeeId);
      return salaryRepository.getHistory(employeeId).map(withPercentChange);
    },
  };
}
