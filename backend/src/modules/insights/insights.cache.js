/**
 * Tiny in-memory cache for computed insights.
 * The data only changes when HR edits it, so results are kept until
 * clear() is called by any employee or salary change.
 */
export function createInsightsCache() {
  const store = new Map();

  return {
    /**
     * Returns the stored value for the key, computing it on first use.
     */
    getOrCompute(key, compute) {
      if (!store.has(key)) {
        store.set(key, compute());
      }
      return store.get(key);
    },

    clear() {
      store.clear();
    },

    get size() {
      return store.size;
    },
  };
}
