/**
 * Pure seeded ball generator for the match simulator.
 * Implemented in Step 2 of the build order.
 */

export function createSeededRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function generateNextBall(_state, _rng = Math.random) {
  throw new Error('Simulator engine not implemented yet');
}
