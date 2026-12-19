import { describe, expect, it } from 'vitest';
import {
  createEmployeeSchema,
  listQuerySchema,
  updateEmployeeSchema,
} from '../../src/modules/employees/employees.schema.js';

const validEmployee = {
  name: 'Asha Rao',
  email: 'Asha.Rao@Acme.example',
  jobTitle: 'Software Engineer',
  department: 'Engineering',
  countryCode: 'IN',
  hireDate: '2026-01-15',
  salary: 2400000,
};

describe('listQuerySchema', () => {
  it('applies defaults for an empty query', () => {
    const query = listQuerySchema.parse({});

    expect(query).toMatchObject({
      sortBy: 'name',
      sortOrder: 'asc',
      page: 1,
      pageSize: 25,
    });
  });

  it('converts page and pageSize from strings', () => {
    const query = listQuerySchema.parse({ page: '3', pageSize: '50' });

    expect(query.page).toBe(3);
    expect(query.pageSize).toBe(50);
  });

  it('rejects a page size above the maximum', () => {
    expect(listQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
  });

  it('treats an empty search as no search', () => {
    expect(listQuerySchema.parse({ search: '  ' }).search).toBeUndefined();
  });

  it('rejects an unknown sort field', () => {
    expect(listQuerySchema.safeParse({ sortBy: 'password' }).success).toBe(
      false,
    );
  });

  it('rejects an unknown country', () => {
    expect(listQuerySchema.safeParse({ country: 'ZZ' }).success).toBe(false);
  });
});

describe('createEmployeeSchema', () => {
  it('accepts a valid employee and normalises the email', () => {
    const result = createEmployeeSchema.parse(validEmployee);

    expect(result.email).toBe('asha.rao@acme.example');
  });

  it('rejects a salary with decimals', () => {
    const result = createEmployeeSchema.safeParse({
      ...validEmployee,
      salary: 100.5,
    });

    expect(result.success).toBe(false);
  });

  it('rejects a zero or negative salary', () => {
    expect(
      createEmployeeSchema.safeParse({ ...validEmployee, salary: 0 }).success,
    ).toBe(false);
    expect(
      createEmployeeSchema.safeParse({ ...validEmployee, salary: -5 }).success,
    ).toBe(false);
  });

  it('rejects an impossible hire date', () => {
    const result = createEmployeeSchema.safeParse({
      ...validEmployee,
      hireDate: '2026-02-30',
    });

    expect(result.success).toBe(false);
  });

  it('rejects fields that are not part of the schema', () => {
    const result = createEmployeeSchema.safeParse({
      ...validEmployee,
      currency: 'USD',
    });

    expect(result.success).toBe(false);
  });
});

describe('updateEmployeeSchema', () => {
  it('accepts a partial update', () => {
    expect(updateEmployeeSchema.parse({ name: 'New Name' })).toEqual({
      name: 'New Name',
    });
  });

  it('rejects an empty update', () => {
    expect(updateEmployeeSchema.safeParse({}).success).toBe(false);
  });

  it('does not allow salary to be edited here', () => {
    expect(updateEmployeeSchema.safeParse({ salary: 1 }).success).toBe(false);
  });

  it('does not allow country or status to be edited here', () => {
    expect(updateEmployeeSchema.safeParse({ countryCode: 'US' }).success).toBe(
      false,
    );
    expect(updateEmployeeSchema.safeParse({ status: 'inactive' }).success).toBe(
      false,
    );
  });
});
