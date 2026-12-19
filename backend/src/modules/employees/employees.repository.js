import { formatEmployeeCode } from '../../utils/employeeCode.js';
import { EMPLOYEE_STATUSES } from './employees.constants.js';

const LIST_COLUMNS = `
  id,
  code,
  name,
  email,
  job_title    AS jobTitle,
  department,
  country_code AS countryCode,
  hire_date    AS hireDate,
  status,
  salary,
  currency
`;

const DETAIL_COLUMNS = `
  ${LIST_COLUMNS},
  created_at AS createdAt,
  updated_at AS updatedAt
`;

// Whitelist: sort keys from the API map to fixed SQL, never user text.
const SORT_COLUMNS = {
  name: 'name COLLATE NOCASE',
  code: 'code',
  jobTitle: 'job_title COLLATE NOCASE',
  department: 'department COLLATE NOCASE',
  country: 'country_code',
  hireDate: 'hire_date',
  salary: 'salary',
  status: 'status',
};

const SORT_DIRECTIONS = { asc: 'ASC', desc: 'DESC' };

const UPDATABLE_COLUMNS = {
  name: 'name',
  email: 'email',
  jobTitle: 'job_title',
  department: 'department',
};

/** Makes %, _ and \ match literally inside a LIKE pattern. */
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function buildWhereClause(filters) {
  const conditions = [];
  const params = {};

  if (filters.search) {
    conditions.push(
      `(name LIKE @search ESCAPE '\\'
        OR email LIKE @search ESCAPE '\\'
        OR code LIKE @search ESCAPE '\\')`,
    );
    params.search = `%${escapeLike(filters.search)}%`;
  }
  if (filters.country) {
    conditions.push('country_code = @country');
    params.country = filters.country;
  }
  if (filters.department) {
    conditions.push('department = @department');
    params.department = filters.department;
  }
  if (filters.jobTitle) {
    conditions.push('job_title = @jobTitle');
    params.jobTitle = filters.jobTitle;
  }
  if (filters.status) {
    conditions.push('status = @status');
    params.status = filters.status;
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params };
}

/**
 * All SQL for employees lives here.
 *
 * @param {import('better-sqlite3').Database} db
 */
export function createEmployeeRepository(db) {
  const findByIdStatement = db.prepare(
    `SELECT ${DETAIL_COLUMNS} FROM employees WHERE id = ?`,
  );

  const findByEmailStatement = db.prepare(
    `SELECT id FROM employees
     WHERE email = @email AND (@excludeId IS NULL OR id != @excludeId)`,
  );

  const nextIdStatement = db.prepare(
    'SELECT COALESCE(MAX(id), 0) + 1 FROM employees',
  );

  const insertEmployee = db.prepare(`
    INSERT INTO employees
      (id, code, name, email, job_title, department, country_code,
       hire_date, salary, currency)
    VALUES
      (@id, @code, @name, @email, @jobTitle, @department, @countryCode,
       @hireDate, @salary, @currency)
  `);

  const insertJoiningSalary = db.prepare(`
    INSERT INTO salary_history
      (employee_id, old_salary, new_salary, currency, effective_date,
       reason, changed_by)
    VALUES
      (@employeeId, NULL, @salary, @currency, @hireDate, 'joining',
       @changedBy)
  `);

  const setStatusStatement = db.prepare(
    `UPDATE employees
     SET status = @status, updated_at = datetime('now')
     WHERE id = @id`,
  );

  // The employee row and its joining salary are written together or not
  // at all. better-sqlite3 is synchronous, so reading the next id inside
  // the transaction cannot race with another writer.
  const createWithJoiningSalary = db.transaction((employee, changedBy) => {
    const id = nextIdStatement.pluck().get();

    insertEmployee.run({ ...employee, id, code: formatEmployeeCode(id) });
    insertJoiningSalary.run({ ...employee, employeeId: id, changedBy });

    return id;
  });

  return {
    /**
     * @returns {{ rows: object[], total: number }}
     */
    list({ sortBy, sortOrder, limit, offset, ...filters }) {
      const { where, params } = buildWhereClause(filters);
      const orderBy = `${SORT_COLUMNS[sortBy]} ${SORT_DIRECTIONS[sortOrder]}`;

      const total = db
        .prepare(`SELECT COUNT(*) FROM employees ${where}`)
        .pluck()
        .get(params);

      // id is a tie-breaker so paging is stable when sort values repeat.
      const rows = db
        .prepare(
          `SELECT ${LIST_COLUMNS} FROM employees ${where}
           ORDER BY ${orderBy}, id ASC
           LIMIT @limit OFFSET @offset`,
        )
        .all({ ...params, limit, offset });

      return { rows, total };
    },

    findById(id) {
      return findByIdStatement.get(id);
    },

    /**
     * @returns {boolean} whether another employee already uses the email
     */
    emailExists(email, excludeId = null) {
      return findByEmailStatement.get({ email, excludeId }) !== undefined;
    },

    create(employee, changedBy) {
      const id = createWithJoiningSalary(employee, changedBy);
      return findByIdStatement.get(id);
    },

    update(id, changes) {
      const fields = Object.keys(changes).filter(
        (field) => field in UPDATABLE_COLUMNS,
      );
      const assignments = fields.map(
        (field) => `${UPDATABLE_COLUMNS[field]} = @${field}`,
      );

      db.prepare(
        `UPDATE employees
         SET ${assignments.join(', ')}, updated_at = datetime('now')
         WHERE id = @id`,
      ).run({ ...changes, id });

      return findByIdStatement.get(id);
    },

    setStatus(id, status) {
      if (!EMPLOYEE_STATUSES.includes(status)) {
        throw new Error(`Unknown status: ${status}`);
      }
      setStatusStatement.run({ id, status });
      return findByIdStatement.get(id);
    },

    getFilterOptions() {
      return {
        countries: db
          .prepare(
            'SELECT code, name, currency, locale FROM countries ORDER BY name',
          )
          .all(),
        departments: db
          .prepare(
            'SELECT DISTINCT department FROM employees ORDER BY department',
          )
          .pluck()
          .all(),
        jobTitles: db
          .prepare(
            `SELECT DISTINCT job_title AS jobTitle, department
             FROM employees ORDER BY job_title`,
          )
          .all(),
      };
    },
  };
}
