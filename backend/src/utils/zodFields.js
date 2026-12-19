import { z } from 'zod';
import { isValidIsoDate } from './dates.js';

/** A real calendar date written as YYYY-MM-DD. */
export const isoDateField = z
  .string()
  .refine(isValidIsoDate, 'Must be a real date in YYYY-MM-DD format');
