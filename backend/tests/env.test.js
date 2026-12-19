import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

describe('loadConfig', () => {
  it('applies defaults when nothing is set', () => {
    const config = loadConfig({});

    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.DATABASE_PATH).toBe('./data/salary.db');
  });

  it('turns SEED_ON_BOOT into a boolean, off by default', () => {
    expect(loadConfig({}).SEED_ON_BOOT).toBe(false);
    expect(loadConfig({ SEED_ON_BOOT: 'true' }).SEED_ON_BOOT).toBe(true);
  });

  it('converts PORT to a number', () => {
    expect(loadConfig({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('throws a readable error for an invalid value', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(
      /Invalid environment configuration: PORT/,
    );
  });
});
