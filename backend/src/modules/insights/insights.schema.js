import { z } from 'zod';
import { COUNTRIES } from '../../config/countries.js';
import {
  DEFAULT_OUTLIER_THRESHOLD_PERCENT,
  MAX_OUTLIER_THRESHOLD_PERCENT,
  MIN_OUTLIER_THRESHOLD_PERCENT,
} from './insights.constants.js';

const COUNTRY_CODES = COUNTRIES.map((country) => country.code);

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

export const statsQuerySchema = z.object({
  country: z.enum(COUNTRY_CODES).optional(),
  department: optionalText,
});

export const outliersQuerySchema = statsQuerySchema.extend({
  thresholdPercent: z.coerce
    .number()
    .int()
    .min(MIN_OUTLIER_THRESHOLD_PERCENT)
    .max(MAX_OUTLIER_THRESHOLD_PERCENT)
    .default(DEFAULT_OUTLIER_THRESHOLD_PERCENT),
});
