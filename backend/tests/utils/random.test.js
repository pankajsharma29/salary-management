import { describe, expect, it } from 'vitest';
import { createRandom } from '../../src/utils/random.js';

function drawNumbers(seed, howMany) {
  const random = createRandom(seed);
  return Array.from({ length: howMany }, () => random.next());
}

describe('createRandom', () => {
  it('produces the same sequence for the same seed', () => {
    expect(drawNumbers(42, 5)).toEqual(drawNumbers(42, 5));
  });

  it('produces different sequences for different seeds', () => {
    expect(drawNumbers(1, 5)).not.toEqual(drawNumbers(2, 5));
  });

  it('keeps next() within [0, 1)', () => {
    drawNumbers(7, 1000).forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    });
  });

  it('returns integers within inclusive bounds', () => {
    const random = createRandom(3);
    const values = Array.from({ length: 500 }, () => random.int(1, 3));

    expect(new Set(values)).toEqual(new Set([1, 2, 3]));
  });

  it('respects weights when picking', () => {
    const random = createRandom(5);
    const items = [
      { name: 'rare', weight: 1 },
      { name: 'common', weight: 99 },
    ];
    const picks = Array.from({ length: 1000 }, () =>
      random.weightedPick(items, (item) => item.weight),
    );
    const commonShare = picks.filter((p) => p.name === 'common').length / 1000;

    expect(commonShare).toBeGreaterThan(0.95);
  });
});
