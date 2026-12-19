import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_PATH: z.string().min(1).default('./data/salary.db'),
  // When true, an empty database is filled with demo data at startup.
  SEED_ON_BOOT: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

/**
 * Parses and validates environment variables.
 * Fails fast at startup with a readable message instead of failing later.
 *
 * @param {Record<string, string | undefined>} source
 * @returns {{
 *   NODE_ENV: string,
 *   PORT: number,
 *   DATABASE_PATH: string,
 *   SEED_ON_BOOT: boolean,
 *   LOG_LEVEL: string,
 * }}
 */
export function loadConfig(source = process.env) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}
