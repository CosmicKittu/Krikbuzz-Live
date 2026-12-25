import { describe, expect, it } from 'vitest';
import { createInitialMatchState } from '@krikbuzz/shared/scoring.js';
import { DEMO_TEAMS } from '../../scripts/seed.js';
import { createSeededRng, generateNextBall } from '../../src/simulator/engine.js';

describe('simulator/engine', () => {
  it('is deterministic for a given RNG seed', () => {
    const match = { matchId: 'demo', teams: DEMO_TEAMS, oversPerInnings: 5, cycle: 1 };
    let stateA = createInitialMatchState(match);
    let stateB = createInitialMatchState(match);
    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);

    for (let i = 0; i < 30; i++) {
      const stepA = generateNextBall(stateA, rngA);
      const stepB = generateNextBall(stateB, rngB);
      expect({ ...stepA.ball, ts: null }).toEqual({ ...stepB.ball, ts: null });
      stateA = stepA.nextState;
      stateB = stepB.nextState;
    }
  });

  it('enforces bowler legality (no consecutive overs, max 1/5th overs) and continuous cycle rollover without resetting seq', () => {
    const oversPerInnings = 10;
    const maxBallsPerBowler = Math.floor(oversPerInnings / 5) * 6;
    const match = { matchId: 'demo', teams: DEMO_TEAMS, oversPerInnings, cycle: 1 };

    let state = createInitialMatchState(match);
    const rng = createSeededRng(1337);
    let prevSeq = 0;
    let rolledOver = false;

    // Track bowler per completed over per (cycle, innings)
    const lastBowlerByInnings = new Map();

    for (let i = 0; i < 300; i++) {
      const { ball, nextState, events } = generateNextBall(state, rng);
      expect(ball.seq).toBe(prevSeq + 1);
      prevSeq = ball.seq;

      if (events.cycleRolledOver) {
        rolledOver = true;
        expect(ball.cycle).toBe(state.cycle + 1);
        expect(ball.innings).toBe(1);
        expect(ball.over).toBe(1);
      }

      if (events.overStarted) {
        const key = `${ball.cycle}:${ball.innings}`;
        const prevOverBowler = lastBowlerByInnings.get(key);
        if (prevOverBowler) {
          expect(ball.bowler).not.toBe(prevOverBowler);
        }
        lastBowlerByInnings.set(key, ball.bowler);
      }

      const activeInn = nextState.innings[ball.innings];
      for (const bowlerStats of Object.values(activeInn.bowlers)) {
        expect(bowlerStats.legalBalls).toBeLessThanOrEqual(maxBallsPerBowler);
      }

      state = nextState;
      if (rolledOver && ball.seq > 50) {
        break;
      }
    }

    expect(rolledOver).toBe(true);
  });
});
