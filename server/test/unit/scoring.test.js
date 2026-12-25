import { describe, expect, it } from 'vitest';
import {
  applyBall,
  calculateRunRate,
  createInitialInningsState,
  createInitialMatchState,
  formatOvers,
  getOpenPredictionWindows,
  isOverOpenForPrediction,
  rebuildMatchState,
} from '@krikbuzz/shared/scoring.js';

const teamA = {
  name: 'Team A',
  shortName: 'TMA',
  players: [
    'A1',
    'A2',
    'A3',
    'A4',
    'A5',
    'A6',
    'A7',
    'A8',
    'A9',
    'A10',
    'A11',
  ],
};

const teamB = {
  name: 'Team B',
  shortName: 'TMB',
  players: [
    'B1',
    'B2',
    'B3',
    'B4',
    'B5',
    'B6',
    'B7',
    'B8',
    'B9',
    'B10',
    'B11',
  ],
};

function makeBall(overrides = {}) {
  return {
    innings: 1,
    over: 1,
    legal: true,
    striker: 'A1',
    nonStriker: 'A2',
    bowler: 'B11',
    runsBat: 0,
    extras: { type: 'none', runs: 0 },
    wicket: null,
    ...overrides,
  };
}

describe('shared/scoring', () => {
  it('formats overs and computes run rate accurately (0.00 before first legal ball)', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(27)).toBe('4.3');

    expect(calculateRunRate(0, 0)).toBe('0.00');
    expect(calculateRunRate(5, 0)).toBe('0.00');
    // 27 legal balls = 4.5 overs, 45 runs => RR = 10.00 (never 45 / 4.3)
    expect(calculateRunRate(45, 27)).toBe('10.00');
  });

  it('handles wides, no-balls, byes, and leg-byes according to cricket rules', () => {
    let state = createInitialInningsState({
      innings: 1,
      battingTeam: teamA,
      bowlingTeam: teamB,
      oversPerInnings: 20,
    });

    // 1) Wide (1): illegal, adds to team & bowler, NOT ball faced by batter
    state = applyBall(
      state,
      makeBall({ legal: false, runsBat: 0, extras: { type: 'wide', runs: 1 } })
    );
    expect(state.runs).toBe(1);
    expect(state.legalBalls).toBe(0);
    expect(state.runRate).toBe('0.00');
    expect(state.batters.A1.balls).toBe(0);
    expect(state.batters.A1.runs).toBe(0);
    expect(state.bowlers.B11.runs).toBe(1);
    expect(state.bowlers.B11.legalBalls).toBe(0);
    expect(state.striker).toBe('A1');

    // 2) No-ball (1) + 4 off bat: illegal, IS ball faced by batter, adds 5 to team & bowler
    state = applyBall(
      state,
      makeBall({ legal: false, runsBat: 4, extras: { type: 'noball', runs: 1 } })
    );
    expect(state.runs).toBe(6);
    expect(state.legalBalls).toBe(0);
    expect(state.batters.A1.balls).toBe(1);
    expect(state.batters.A1.runs).toBe(4);
    expect(state.batters.A1.fours).toBe(1);
    expect(state.bowlers.B11.runs).toBe(6);
    expect(state.striker).toBe('A1');

    // 3) Bye (1): legal ball faced, counts for team, NOT batter runs, NOT bowler runs; odd run rotates strike
    state = applyBall(
      state,
      makeBall({ legal: true, runsBat: 0, extras: { type: 'bye', runs: 1 } })
    );
    expect(state.runs).toBe(7);
    expect(state.legalBalls).toBe(1);
    expect(state.batters.A1.balls).toBe(2);
    expect(state.batters.A1.runs).toBe(4);
    expect(state.bowlers.B11.runs).toBe(6);
    expect(state.bowlers.B11.legalBalls).toBe(1);
    expect(state.striker).toBe('A2');
    expect(state.nonStriker).toBe('A1');

    // 4) Leg-bye (2): legal ball faced, counts for team, NOT batter or bowler; even runs keep strike
    state = applyBall(
      state,
      makeBall({
        striker: state.striker,
        nonStriker: state.nonStriker,
        legal: true,
        runsBat: 0,
        extras: { type: 'legbye', runs: 2 },
      })
    );
    expect(state.runs).toBe(9);
    expect(state.legalBalls).toBe(2);
    expect(state.batters.A2.balls).toBe(1);
    expect(state.batters.A2.runs).toBe(0);
    expect(state.bowlers.B11.runs).toBe(6);
    expect(state.striker).toBe('A2');
  });

  it('does not credit run-outs to the bowler, credits other wickets, and rotates strike on over end', () => {
    let state = createInitialInningsState({
      innings: 1,
      battingTeam: teamA,
      bowlingTeam: teamB,
      oversPerInnings: 20,
    });

    // Ball 1: run-out (no bowler wicket)
    state = applyBall(
      state,
      makeBall({
        striker: state.striker,
        nonStriker: state.nonStriker,
        wicket: { kind: 'runout', playerOut: 'A1', fielder: 'B5' },
      })
    );
    expect(state.wickets).toBe(1);
    expect(state.bowlers.B11.wickets).toBe(0);
    expect(state.striker).toBe('A3');

    // Ball 2: bowled (bowler wicket)
    state = applyBall(
      state,
      makeBall({
        striker: state.striker,
        nonStriker: state.nonStriker,
        wicket: { kind: 'bowled', playerOut: 'A3', fielder: null },
      })
    );
    expect(state.wickets).toBe(2);
    expect(state.bowlers.B11.wickets).toBe(1);
    expect(state.striker).toBe('A4');

    // Balls 3-6: dot balls complete over 1 -> strike rotates from A4 to A2 and maiden is counted
    for (let i = 0; i < 4; i++) {
      state = applyBall(
        state,
        makeBall({
          striker: state.striker,
          nonStriker: state.nonStriker,
          runsBat: 0,
        })
      );
    }
    expect(state.overs).toBe('1.0');
    expect(state.bowlers.B11.maidens).toBe(1);
    expect(state.striker).toBe('A2');
    expect(state.nonStriker).toBe('A4');
    expect(state.lastOverBowler).toBe('B11');
  });

  it('ends innings on 10 wickets (all out), overs complete, and target chased', () => {
    // 1) All out
    let allOutState = createInitialInningsState({
      innings: 1,
      battingTeam: teamA,
      bowlingTeam: teamB,
      oversPerInnings: 20,
    });
    for (let w = 0; w < 10; w++) {
      allOutState = applyBall(
        allOutState,
        makeBall({
          over: Math.floor(w / 6) + 1,
          striker: allOutState.striker,
          nonStriker: allOutState.nonStriker,
          wicket: { kind: 'bowled', playerOut: allOutState.striker, fielder: null },
        })
      );
    }
    expect(allOutState.completed).toBe(true);
    expect(allOutState.endReason).toBe('all_out');
    expect(allOutState.wickets).toBe(10);

    // 2) Overs complete & chase completed at match level
    let matchState = createInitialMatchState({
      matchId: 'demo',
      teams: [teamA, teamB],
      oversPerInnings: 1,
      cycle: 1,
    });

    // Innings 1: 6 legal balls scoring 10 total runs (target becomes 11)
    for (let b = 1; b <= 6; b++) {
      const inn1 = matchState.innings[1];
      matchState = applyBall(matchState, {
        seq: b,
        cycle: 1,
        innings: 1,
        over: 1,
        ballInOver: b,
        legal: true,
        striker: inn1.striker,
        nonStriker: inn1.nonStriker,
        bowler: 'B11',
        runsBat: b === 1 ? 6 : b === 2 ? 4 : 0,
        extras: { type: 'none', runs: 0 },
        wicket: null,
      });
    }
    expect(matchState.innings[1].completed).toBe(true);
    expect(matchState.innings[1].endReason).toBe('overs_complete');
    expect(matchState.currentInnings).toBe(2);
    expect(matchState.innings[2].target).toBe(11);

    // Innings 2: two sixes chase the target in 2 balls
    for (let b = 1; b <= 2; b++) {
      const inn2 = matchState.innings[2];
      matchState = applyBall(matchState, {
        seq: 6 + b,
        cycle: 1,
        innings: 2,
        over: 1,
        ballInOver: b,
        legal: true,
        striker: inn2.striker,
        nonStriker: inn2.nonStriker,
        bowler: 'A11',
        runsBat: 6,
        extras: { type: 'none', runs: 0 },
        wicket: null,
      });
    }
    expect(matchState.innings[2].completed).toBe(true);
    expect(matchState.innings[2].endReason).toBe('target_chased');
    expect(matchState.completed).toBe(true);
    expect(matchState.result).toMatch(/Team B won by 10 wickets/);
  });

  it('computes open prediction windows accurately', () => {
    const match = { matchId: 'demo', teams: [teamA, teamB], oversPerInnings: 5, cycle: 1 };
    let state = rebuildMatchState(match, []);

    // During innings 1 over 1, innings 1 over 2 AND innings 2 over 1 are open
    state = applyBall(state, makeBall({ seq: 1, cycle: 1, innings: 1, over: 1 }));
    expect(getOpenPredictionWindows(state)).toEqual([
      { innings: 1, over: 2 },
      { innings: 2, over: 1 },
    ]);
    expect(isOverOpenForPrediction(state, 1, 1)).toBe(false);
    expect(isOverOpenForPrediction(state, 1, 2)).toBe(true);
    expect(isOverOpenForPrediction(state, 2, 1)).toBe(true);
    expect(isOverOpenForPrediction(state, 1, 3)).toBe(false);
  });
});
