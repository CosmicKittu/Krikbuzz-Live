export const BUCKETS = ['0-5', '6-10', '11+'];

/**
 * Map total runs scored in an over (including extras) to its prediction bucket.
 * @param {number} runs
 * @returns {'0-5' | '6-10' | '11+'}
 */
export function bucketFor(runs) {
  if (!Number.isFinite(runs) || runs < 0) {
    throw new RangeError(`Invalid over runs: ${runs}`);
  }
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Score a prediction against the actual bucket.
 * Exact match = 10, adjacent bucket = 3, otherwise 0.
 * @param {'0-5' | '6-10' | '11+'} predicted
 * @param {'0-5' | '6-10' | '11+'} actual
 * @returns {number}
 */
export function pointsFor(predicted, actual) {
  const predIndex = BUCKETS.indexOf(predicted);
  const actualIndex = BUCKETS.indexOf(actual);
  if (predIndex === -1 || actualIndex === -1) {
    throw new RangeError(`Invalid bucket: predicted=${predicted}, actual=${actual}`);
  }
  const distance = Math.abs(predIndex - actualIndex);
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}
