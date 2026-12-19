import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeededTestDatabase, createTestApp } from '../helpers.js';

const FIXED_TODAY = new Date('2026-12-19T10:00:00Z');

let db;
let api;
let id; // an active employee, chosen from the data rather than assumed

beforeEach(() => {
  db = createSeededTestDatabase(100);
  api = request(createTestApp({ db, clock: () => FIXED_TODAY }));
  id = db
    .prepare(
      "SELECT id FROM employees WHERE status = 'active' ORDER BY id LIMIT 1",
    )
    .pluck()
    .get();
});

const validChange = {
  newSalary: 0,
  effectiveDate: '2026-12-10',
  reason: 'promotion',
};

function currentSalaryOf(id) {
  return db
    .prepare('SELECT salary FROM employees WHERE id = ?')
    .pluck()
    .get(id);
}

function historyCountOf(id) {
  return db
    .prepare('SELECT COUNT(*) FROM salary_history WHERE employee_id = ?')
    .pluck()
    .get(id);
}

function changeFor(id, overrides = {}) {
  const salary = currentSalaryOf(id);
  return {
    ...validChange,
    newSalary: Math.round(salary * 1.1),
    ...overrides,
  };
}

describe('POST /api/employees/:id/salary-changes', () => {
  it('updates the salary and returns the change with its percentage', async () => {
    const before = currentSalaryOf(id);
    const body = changeFor(id);

    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(body);

    expect(response.status).toBe(201);
    expect(response.body.data.employee.salary).toBe(body.newSalary);
    expect(response.body.data.change).toMatchObject({
      oldSalary: before,
      newSalary: body.newSalary,
      reason: 'promotion',
      effectiveDate: '2026-12-10',
      changePercent: expect.any(Number),
    });
  });

  it('appends to the history without touching earlier rows', async () => {
    const before = db
      .prepare('SELECT * FROM salary_history WHERE employee_id = ? ORDER BY id')
      .all(id);

    await api.post(`/api/employees/${id}/salary-changes`).send(changeFor(id));

    const after = db
      .prepare('SELECT * FROM salary_history WHERE employee_id = ? ORDER BY id')
      .all(id);

    expect(after).toHaveLength(before.length + 1);
    expect(after.slice(0, before.length)).toEqual(before);
  });

  it('keeps the current salary equal to the newest history row', async () => {
    await api.post(`/api/employees/${id}/salary-changes`).send(changeFor(id));

    const history = await api.get(`/api/employees/${id}/salary-history`);

    expect(history.body.data[0].newSalary).toBe(currentSalaryOf(id));
  });

  it('records the currency of the employee', async () => {
    const employee = db
      .prepare('SELECT currency FROM employees WHERE id = ?')
      .get(id);

    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id));

    expect(response.body.data.change.currency).toBe(employee.currency);
  });

  it('shows the new salary in the employee list', async () => {
    const body = changeFor(id);
    await api.post(`/api/employees/${id}/salary-changes`).send(body);

    const response = await api.get(`/api/employees/${id}`);

    expect(response.body.data.salary).toBe(body.newSalary);
  });

  it('returns 404 for an unknown employee', async () => {
    const response = await api
      .post('/api/employees/99999/salary-changes')
      .send(changeFor(id));

    expect(response.status).toBe(404);
  });

  it('returns 409 for an inactive employee', async () => {
    await api.post(`/api/employees/${id}/deactivate`);

    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id));

    expect(response.status).toBe(409);
    expect(currentSalaryOf(id)).not.toBe(changeFor(id).newSalary);
  });

  it('refuses an employee who is already inactive', async () => {
    const inactiveId = db
      .prepare("SELECT id FROM employees WHERE status = 'inactive' LIMIT 1")
      .pluck()
      .get();

    const response = await api
      .post(`/api/employees/${inactiveId}/salary-changes`)
      .send({
        newSalary: 1000,
        effectiveDate: '2026-12-10',
        reason: 'correction',
      });

    expect(response.status).toBe(409);
  });

  it('rejects the same salary as the current one', async () => {
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id, { newSalary: currentSalaryOf(id) }));

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('newSalary');
  });

  it('rejects a future effective date', async () => {
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id, { effectiveDate: '2027-01-15' }));

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('effectiveDate');
  });

  it('rejects a date before the previous change', async () => {
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id, { effectiveDate: '2000-01-01' }));

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].message).toMatch(/last change/);
  });

  it('does not accept joining as a reason', async () => {
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id, { reason: 'joining' }));

    expect(response.status).toBe(400);
  });

  it('does not accept a currency or employee id in the body', async () => {
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send({ ...changeFor(id), currency: 'USD', employeeId: 2 });

    expect(response.status).toBe(400);
  });

  it('allows two changes in a row, each building on the last', async () => {
    const first = changeFor(id);
    await api.post(`/api/employees/${id}/salary-changes`).send(first);

    const second = {
      newSalary: first.newSalary + 10000,
      effectiveDate: '2026-12-15',
      reason: 'correction',
    };
    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(second);

    expect(response.status).toBe(201);
    expect(response.body.data.change.oldSalary).toBe(first.newSalary);
  });
});

describe('atomicity', () => {
  it('rolls back the salary when the history row cannot be written', async () => {
    // Make the history insert fail after the salary update has run.
    db.exec(`
      CREATE TRIGGER fail_history_insert
      BEFORE INSERT ON salary_history
      WHEN NEW.reason = 'correction'
      BEGIN SELECT RAISE(ABORT, 'simulated failure'); END
    `);
    const salaryBefore = currentSalaryOf(id);
    const historyBefore = historyCountOf(id);

    const response = await api
      .post(`/api/employees/${id}/salary-changes`)
      .send(changeFor(id, { reason: 'correction' }));

    expect(response.status).toBe(500);
    expect(currentSalaryOf(id)).toBe(salaryBefore);
    expect(historyCountOf(id)).toBe(historyBefore);
  });
});

describe('GET /api/employees/:id/salary-history', () => {
  it('returns the history newest first', async () => {
    const response = await api.get(`/api/employees/${id}/salary-history`);
    const dates = response.body.data.map((row) => row.effectiveDate);

    expect(response.status).toBe(200);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('ends with the joining salary, which has no percentage', async () => {
    const response = await api.get(`/api/employees/${id}/salary-history`);
    const oldest = response.body.data.at(-1);

    expect(oldest).toMatchObject({
      reason: 'joining',
      oldSalary: null,
      changePercent: null,
    });
  });

  it('gives every later row a percentage change', async () => {
    const response = await api.get(`/api/employees/${id}/salary-history`);
    const changes = response.body.data.slice(0, -1);

    changes.forEach((row) => {
      expect(typeof row.changePercent).toBe('number');
    });
  });

  it('returns 404 for an unknown employee', async () => {
    const response = await api.get('/api/employees/99999/salary-history');

    expect(response.status).toBe(404);
  });
});
