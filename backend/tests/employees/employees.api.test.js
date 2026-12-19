import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeededTestDatabase, createTestApp } from '../helpers.js';

let db;
let api;

beforeEach(() => {
  db = createSeededTestDatabase(200);
  api = request(createTestApp({ db }));
});

const newEmployee = {
  name: 'Asha Rao',
  email: 'asha.rao@acme.example',
  jobTitle: 'Software Engineer',
  department: 'Engineering',
  countryCode: 'IN',
  hireDate: '2026-01-15',
  salary: 2400000,
};

describe('GET /api/employees', () => {
  it('returns the first page with pagination details', async () => {
    const response = await api.get('/api/employees?pageSize=10');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(10);
    expect(response.body.pagination).toEqual({
      page: 1,
      pageSize: 10,
      total: 200,
      totalPages: 20,
    });
  });

  it('returns different employees on different pages', async () => {
    const first = await api.get('/api/employees?pageSize=10&page=1');
    const second = await api.get('/api/employees?pageSize=10&page=2');

    const firstIds = first.body.data.map((e) => e.id);
    const secondIds = second.body.data.map((e) => e.id);

    expect(firstIds.some((id) => secondIds.includes(id))).toBe(false);
  });

  it('returns only list columns, not audit timestamps', async () => {
    const response = await api.get('/api/employees?pageSize=1');

    expect(Object.keys(response.body.data[0]).sort()).toEqual(
      [
        'code',
        'countryCode',
        'currency',
        'department',
        'email',
        'hireDate',
        'id',
        'jobTitle',
        'name',
        'salary',
        'status',
      ].sort(),
    );
  });

  it('filters by country', async () => {
    const response = await api.get('/api/employees?country=DE&pageSize=100');

    expect(response.body.data.length).toBeGreaterThan(0);
    response.body.data.forEach((employee) => {
      expect(employee.countryCode).toBe('DE');
      expect(employee.currency).toBe('EUR');
    });
  });

  it('combines filters', async () => {
    const response = await api.get(
      '/api/employees?country=IN&department=Engineering&pageSize=100',
    );

    response.body.data.forEach((employee) => {
      expect(employee.countryCode).toBe('IN');
      expect(employee.department).toBe('Engineering');
    });
  });

  it('sorts by salary, highest first', async () => {
    const response = await api.get(
      '/api/employees?country=US&sortBy=salary&sortOrder=desc&pageSize=100',
    );
    const salaries = response.body.data.map((e) => e.salary);

    expect(salaries).toEqual([...salaries].sort((a, b) => b - a));
  });

  it('searches by employee code', async () => {
    const response = await api.get('/api/employees?search=EMP-00007');

    expect(response.body.data.map((e) => e.code)).toEqual(['EMP-00007']);
  });

  it('searches by name, ignoring case', async () => {
    const target = db.prepare('SELECT name FROM employees WHERE id = 1').get();

    const response = await api.get(
      `/api/employees?search=${encodeURIComponent(target.name.toUpperCase())}&pageSize=100`,
    );

    expect(response.body.data.map((e) => e.id)).toContain(1);
  });

  it('treats % in a search as plain text, not a wildcard', async () => {
    const response = await api.get('/api/employees?search=%25');

    expect(response.body.pagination.total).toBe(0);
  });

  it('returns an empty page, not an error, for a page past the end', async () => {
    const response = await api.get('/api/employees?page=999&pageSize=25');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it('rejects invalid query values with field details', async () => {
    const response = await api.get('/api/employees?pageSize=1000&sortBy=oops');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((d) => d.field).sort()).toEqual([
      'pageSize',
      'sortBy',
    ]);
  });
});

describe('GET /api/employees/filter-options', () => {
  it('returns countries, departments, job titles and statuses', async () => {
    const response = await api.get('/api/employees/filter-options');

    expect(response.status).toBe(200);
    expect(response.body.data.countries).toHaveLength(4);
    expect(response.body.data.departments).toContain('Engineering');
    expect(response.body.data.statuses).toEqual(['active', 'inactive']);
    expect(response.body.data.jobTitles[0]).toHaveProperty('department');
  });
});

describe('GET /api/employees/:id', () => {
  it('returns one employee with timestamps', async () => {
    const response = await api.get('/api/employees/1');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id: 1, code: 'EMP-00001' });
    expect(response.body.data).toHaveProperty('createdAt');
  });

  it('returns 404 for an unknown id', async () => {
    const response = await api.get('/api/employees/99999');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for an id that is not a number', async () => {
    const response = await api.get('/api/employees/abc');

    expect(response.status).toBe(400);
  });
});

describe('POST /api/employees', () => {
  it('creates an employee with the next code and the country currency', async () => {
    const response = await api.post('/api/employees').send(newEmployee);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: 201,
      code: 'EMP-00201',
      currency: 'INR',
      status: 'active',
      salary: 2400000,
    });
  });

  it('records the starting salary in the history', async () => {
    const response = await api.post('/api/employees').send(newEmployee);

    const history = db
      .prepare('SELECT * FROM salary_history WHERE employee_id = ?')
      .all(response.body.data.id);

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      old_salary: null,
      new_salary: 2400000,
      currency: 'INR',
      effective_date: '2026-01-15',
      reason: 'joining',
    });
  });

  it('stores the email in lower case', async () => {
    const response = await api
      .post('/api/employees')
      .send({ ...newEmployee, email: 'ASHA.RAO@ACME.EXAMPLE' });

    expect(response.body.data.email).toBe('asha.rao@acme.example');
  });

  it('returns 409 for a duplicate email', async () => {
    await api.post('/api/employees').send(newEmployee);

    const response = await api.post('/api/employees').send(newEmployee);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('does not create anything when validation fails', async () => {
    const response = await api
      .post('/api/employees')
      .send({ ...newEmployee, salary: -1 });

    const count = db.prepare('SELECT COUNT(*) FROM employees').pluck().get();

    expect(response.status).toBe(400);
    expect(count).toBe(200);
  });

  it('rejects a currency sent by the client', async () => {
    const response = await api
      .post('/api/employees')
      .send({ ...newEmployee, currency: 'USD' });

    expect(response.status).toBe(400);
  });

  it('returns a clear 400 for malformed JSON', async () => {
    const response = await api
      .post('/api/employees')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});

describe('PATCH /api/employees/:id', () => {
  it('updates the given fields only', async () => {
    const before = await api.get('/api/employees/1');

    const response = await api
      .patch('/api/employees/1')
      .send({ jobTitle: 'Principal Engineer' });

    expect(response.status).toBe(200);
    expect(response.body.data.jobTitle).toBe('Principal Engineer');
    expect(response.body.data.name).toBe(before.body.data.name);
  });

  it('refuses to change salary through the general update', async () => {
    const response = await api.patch('/api/employees/1').send({ salary: 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((d) => d.field)).toContain('salary');
  });

  it('returns 409 when the email belongs to another employee', async () => {
    const other = await api.get('/api/employees/2');

    const response = await api
      .patch('/api/employees/1')
      .send({ email: other.body.data.email });

    expect(response.status).toBe(409);
  });

  it('returns 404 for an unknown employee', async () => {
    const response = await api
      .patch('/api/employees/99999')
      .send({ name: 'Xy' });

    expect(response.status).toBe(404);
  });
});

describe('deactivate and reactivate', () => {
  it('deactivates and reactivates an employee', async () => {
    const off = await api.post('/api/employees/1/deactivate');
    const on = await api.post('/api/employees/1/reactivate');

    expect(off.body.data.status).toBe('inactive');
    expect(on.body.data.status).toBe('active');
  });

  it('keeps the employee and the salary history when deactivated', async () => {
    await api.post('/api/employees/1/deactivate');

    const history = db
      .prepare('SELECT COUNT(*) FROM salary_history WHERE employee_id = 1')
      .pluck()
      .get();
    const inactive = await api.get(
      '/api/employees?status=inactive&pageSize=100',
    );

    expect(history).toBeGreaterThan(0);
    expect(inactive.body.data.map((e) => e.id)).toContain(1);
  });
});
