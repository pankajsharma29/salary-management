import { describe, expect, it } from 'vitest';
import { createEmployeeService } from '../../src/modules/employees/employees.service.js';
import { createFakeRepository } from './fakeRepository.js';

const existing = {
  id: 1,
  name: 'Existing Person',
  email: 'existing@acme.example',
  status: 'active',
};

const newEmployee = {
  name: 'Asha Rao',
  email: 'asha@acme.example',
  jobTitle: 'Software Engineer',
  department: 'Engineering',
  countryCode: 'GB',
  hireDate: '2026-01-15',
  salary: 65000,
};

function setup(initial = [existing]) {
  const repository = createFakeRepository(initial);
  return { repository, service: createEmployeeService({ repository }) };
}

describe('list', () => {
  it('converts page and pageSize into limit and offset', () => {
    const { repository, service } = setup();

    service.list({ page: 3, pageSize: 25, sortBy: 'name', sortOrder: 'asc' });

    expect(repository.calls.list[0]).toMatchObject({ limit: 25, offset: 50 });
  });

  it('returns pagination details with the total page count', () => {
    const { service } = setup();

    const result = service.list({ page: 1, pageSize: 10 });

    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    });
  });
});

describe('getById', () => {
  it('returns the employee', () => {
    const { service } = setup();

    expect(service.getById(1).name).toBe('Existing Person');
  });

  it('throws NotFoundError for an unknown id', () => {
    const { service } = setup();

    expect(() => service.getById(99)).toThrow(/not found/);
  });
});

describe('create', () => {
  it('sets the currency from the country', () => {
    const { repository, service } = setup();

    service.create(newEmployee, 'hr@acme.example');

    expect(repository.calls.create[0].employee.currency).toBe('GBP');
  });

  it('passes the acting user so the history records who did it', () => {
    const { repository, service } = setup();

    service.create(newEmployee, 'hr@acme.example');

    expect(repository.calls.create[0].changedBy).toBe('hr@acme.example');
  });

  it('rejects a duplicate email with a conflict', () => {
    const { service } = setup();

    expect(() =>
      service.create({ ...newEmployee, email: existing.email }),
    ).toThrow(/already exists/);
  });
});

describe('update', () => {
  it('updates an existing employee', () => {
    const { repository, service } = setup();

    service.update(1, { name: 'Renamed' });

    expect(repository.calls.update[0]).toEqual({
      id: 1,
      changes: { name: 'Renamed' },
    });
  });

  it('throws NotFoundError for an unknown id', () => {
    const { service } = setup();

    expect(() => service.update(99, { name: 'X' })).toThrow(/not found/);
  });

  it('rejects an email that belongs to someone else', () => {
    const other = { id: 2, email: 'other@acme.example', status: 'active' };
    const { service } = setup([existing, other]);

    expect(() => service.update(1, { email: other.email })).toThrow(
      /already exists/,
    );
  });

  it('allows keeping your own email', () => {
    const { service } = setup();

    expect(() => service.update(1, { email: existing.email })).not.toThrow();
  });
});

describe('deactivate and reactivate', () => {
  it('deactivates an active employee', () => {
    const { service } = setup();

    expect(service.deactivate(1).status).toBe('inactive');
  });

  it('does nothing when the employee is already inactive', () => {
    const { repository, service } = setup([
      { ...existing, status: 'inactive' },
    ]);

    service.deactivate(1);

    expect(repository.calls.setStatus).toHaveLength(0);
  });

  it('reactivates an inactive employee', () => {
    const { service } = setup([{ ...existing, status: 'inactive' }]);

    expect(service.reactivate(1).status).toBe('active');
  });
});

describe('onDataChanged', () => {
  function setupWithHook(initial = [existing]) {
    const repository = createFakeRepository(initial);
    let calls = 0;
    const service = createEmployeeService({
      repository,
      onDataChanged: () => {
        calls += 1;
      },
    });
    return { service, calls: () => calls };
  }

  it('runs after create, update, deactivate and reactivate', () => {
    const { service, calls } = setupWithHook();

    service.create(newEmployee);
    service.update(1, { name: 'Renamed' });
    service.deactivate(1);
    service.reactivate(1);

    expect(calls()).toBe(4);
  });

  it('does not run when nothing changed', () => {
    const { service, calls } = setupWithHook([
      { ...existing, status: 'inactive' },
    ]);

    service.deactivate(1);

    expect(calls()).toBe(0);
  });

  it('does not run when the change is refused', () => {
    const { service, calls } = setupWithHook();

    expect(() =>
      service.create({ ...newEmployee, email: existing.email }),
    ).toThrow();

    expect(calls()).toBe(0);
  });
});
