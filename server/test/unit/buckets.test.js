import { describe, expect, it } from 'vitest';
import { bucketFor, pointsFor } from '@krikbuzz/shared/buckets.js';

describe('shared/buckets', () => {
  it('maps boundary run counts accurately', () => {
    expect(bucketFor(0)).toBe('0-5');
    expect(bucketFor(5)).toBe('0-5');
    expect(bucketFor(6)).toBe('6-10');
    expect(bucketFor(10)).toBe('6-10');
    expect(bucketFor(11)).toBe('11+');
    expect(bucketFor(36)).toBe('11+');
  });

  it('rejects negative or non-finite run counts', () => {
    expect(() => bucketFor(-1)).toThrow(RangeError);
    expect(() => bucketFor(Number.NaN)).toThrow(RangeError);
  });

  it('scores exact, adjacent, and non-adjacent buckets', () => {
    expect(pointsFor('0-5', '0-5')).toBe(10);
    expect(pointsFor('6-10', '6-10')).toBe(10);
    expect(pointsFor('11+', '11+')).toBe(10);

    expect(pointsFor('0-5', '6-10')).toBe(3);
    expect(pointsFor('6-10', '0-5')).toBe(3);
    expect(pointsFor('6-10', '11+')).toBe(3);
    expect(pointsFor('11+', '6-10')).toBe(3);

    expect(pointsFor('0-5', '11+')).toBe(0);
    expect(pointsFor('11+', '0-5')).toBe(0);
  });
});
