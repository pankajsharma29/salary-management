import { z } from 'zod';
import { COUNTRIES } from '../../config/countries.js';
import { isValidIsoDate } from '../../utils/dates.js';
import {
  DEFAULT_PAGE_SIZE,
  EMPLOYEE_STATUSES,
  MAX_PAGE_SIZE,
  MAX_SALARY,
  SORT_FIELDS,
  SORT_ORDERS,
} from './employees.constants.js';

const COUNTRY_CODES = COUNTRIES.map((country) => country.code);

// Text filters arrive as query strings. An empty value means "no filter".
const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const requiredText = (max) => z.string().trim().min(2).max(max);

const isoDate = z
  .string()
  .refine(isValidIsoDate, 'Must be a real date in YYYY-MM-DD format');

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listQuerySchema = z.object({
  search: optionalText,
  country: z.enum(COUNTRY_CODES).optional(),
  department: optionalText,
  jobTitle: optionalText,
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  sortBy: z.enum(SORT_FIELDS).default('name'),
  sortOrder: z.enum(SORT_ORDERS).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});

export const createEmployeeSchema = z
  .object({
    name: requiredText(100),
    email,
    jobTitle: requiredText(100),
    department: requiredText(100),
    countryCode: z.enum(COUNTRY_CODES),
    hireDate: isoDate,
    salary: z.number().int().positive().max(MAX_SALARY),
  })
  .strict();

// Salary, country and status are deliberately not editable here.
// Salary changes need history (see the salary module); status has its own
// endpoints; changing country would change the currency.
export const updateEmployeeSchema = z
  .object({
    name: requiredText(100),
    email,
    jobTitle: requiredText(100),
    department: requiredText(100),
  })
  .partial()
  .strict()
  .refine(
    (changes) => Object.keys(changes).length > 0,
    'Provide at least one field to update',
  );
