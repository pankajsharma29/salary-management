const UINT32_RANGE = 4294967296;

/**
 * Seeded pseudo-random generator (mulberry32).
 * The same seed always produces the same sequence, which makes the seed
 * data and the tests reproducible. Not suitable for security purposes.
 *
 * @param {number} seed
 */
export function createRandom(seed) {
  let state = seed >>> 0;

  /** @returns {number} float in [0, 1) */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  }

  /** @returns {number} float in [min, max) */
  function float(min, max) {
    return min + next() * (max - min);
  }

  /** @returns {number} integer in [min, max], both inclusive */
  function int(min, max) {
    return Math.floor(float(min, max + 1));
  }

  /** @returns {boolean} true with the given probability */
  function chance(probability) {
    return next() < probability;
  }

  function pick(items) {
    return items[int(0, items.length - 1)];
  }

  /**
   * @param {Array} items
   * @param {(item: any) => number} weightOf
   */
  function weightedPick(items, weightOf) {
    const total = items.reduce((sum, item) => sum + weightOf(item), 0);
    let threshold = float(0, total);

    for (const item of items) {
      threshold -= weightOf(item);
      if (threshold < 0) {
        return item;
      }
    }
    return items[items.length - 1];
  }

  return { next, float, int, chance, pick, weightedPick };
}
