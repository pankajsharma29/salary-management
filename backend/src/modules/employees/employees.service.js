import { COUNTRIES } from '../../config/countries.js';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors.js';
import { EMPLOYEE_STATUSES } from './employees.constants.js';

const CURRENCY_BY_COUNTRY = new Map(
  COUNTRIES.map((country) => [country.code, country.currency]),
);

const DEFAULT_ACTOR = 'system';
const EMAIL_TAKEN_MESSAGE = 'An employee with this email already exists';

/**
 * Business rules for employees. No SQL here, so it can be tested with a
 * fake repository.
 *
 * @param {{ repository: ReturnType<
 *   typeof import('./employees.repository.js').createEmployeeRepository>,
 *   onDataChanged?: () => void }} deps
 *   onDataChanged runs after every successful change, so that cached
 *   reports (insights) can be refreshed without this module knowing them.
 */
export function createEmployeeService({
  repository,
  onDataChanged = () => {},
}) {
  function requireEmployee(id) {
    const employee = repository.findById(id);

    if (!employee) {
      throw new NotFoundError(`Employee ${id} not found`);
    }
    return employee;
  }

  function changeStatus(id, status) {
    const employee = requireEmployee(id);

    // Repeating the same change is harmless, so it is not an error.
    if (employee.status === status) {
      return employee;
    }
    const updated = repository.setStatus(id, status);
    onDataChanged();
    return updated;
  }

  return {
    list(query) {
      const { page, pageSize, ...rest } = query;
      const { rows, total } = repository.list({
        ...rest,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      });

      return {
        data: rows,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },

    getById(id) {
      return requireEmployee(id);
    },

    /**
     * The currency always follows the country, so the two cannot disagree.
     * The first salary is recorded in the history as the joining salary.
     */
    create(input, actor = DEFAULT_ACTOR) {
      const currency = CURRENCY_BY_COUNTRY.get(input.countryCode);

      if (!currency) {
        throw new ValidationError(`Unknown country: ${input.countryCode}`);
      }
      if (repository.emailExists(input.email)) {
        throw new ConflictError(EMAIL_TAKEN_MESSAGE);
      }

      const created = repository.create({ ...input, currency }, actor);
      onDataChanged();
      return created;
    },

    update(id, changes) {
      requireEmployee(id);

      if (changes.email && repository.emailExists(changes.email, id)) {
        throw new ConflictError(EMAIL_TAKEN_MESSAGE);
      }
      const updated = repository.update(id, changes);
      onDataChanged();
      return updated;
    },

    deactivate(id) {
      return changeStatus(id, EMPLOYEE_STATUSES[1]);
    },

    reactivate(id) {
      return changeStatus(id, EMPLOYEE_STATUSES[0]);
    },

    getFilterOptions() {
      return {
        ...repository.getFilterOptions(),
        statuses: EMPLOYEE_STATUSES,
      };
    },
  };
}
