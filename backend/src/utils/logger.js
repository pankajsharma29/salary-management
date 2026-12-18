import pino from 'pino';

/**
 * @param {string} level
 * @returns {import('pino').Logger}
 */
export function createLogger(level) {
  return pino({ level });
}
