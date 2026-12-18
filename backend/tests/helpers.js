import pino from 'pino';
import { createApp } from '../src/app.js';

/**
 * App with logging silenced, so test output stays readable.
 */
export function createTestApp() {
  return createApp({ logger: pino({ level: 'silent' }) });
}
