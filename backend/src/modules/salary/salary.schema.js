import { z } from 'zod';
import { MAX_SALARY } from '../../config/limits.js';
import { isoDateField } from '../../utils/zodFields.js';
import { SALARY_CHANGE_REASONS } from './salary.constants.js';

export const salaryChangeSchema = z
  .object({
    newSalary: z.number().int().positive().max(MAX_SALARY),
    effectiveDate: isoDateField,
    reason: z.enum(SALARY_CHANGE_REASONS),
  })
  .strict();
