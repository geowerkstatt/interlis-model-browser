/** Counts one more of the key in a Map of numbers. */
export const increase = (counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1);

/** The keys of a Map of numbers, the highest number first and equal ones alphabetically. */
export const byCount = (counts) =>
  [...counts].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)).map(([key]) => key);
