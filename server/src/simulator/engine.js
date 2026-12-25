/**
 * Pure seeded ball generator for the match simulator.
 * Enforces all cricket rules (bowler rotation, 1/5th over cap, legal/extra deliveries,
 * innings transitions, and continuous cycle rollover without pauses).
 */
import {
  applyBall,
  createInitialMatchState,
  extractScoreSnapshot,
} from '@krikbuzz/shared/scoring.js';

export function createSeededRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function pickFrom(list, rng) {
  if (!list || list.length === 0) return null;
  return list[Math.floor(rng() * list.length)];
}

/**
 * Select a legal bowler for the current over:
 * - Same bowler stays on for all deliveries within an over.
 * - Cannot bowl consecutive overs (bowler !== lastOverBowler).
 * - Cannot exceed floor(oversPerInnings / 5) overs (minimum 1 for short test matches).
 */
export function selectBowler(inningsState, rng) {
  const overInProgress = Boolean(inningsState.startedOvers?.[inningsState.currentOver]);
  if (overInProgress && inningsState.currentBowler) {
    return inningsState.currentBowler;
  }

  const players = inningsState.bowlingTeam?.players ?? [];
  // Prefer specialist bowlers (bottom half of XI), fall back to full squad if needed
  const preferred = players.length >= 6 ? players.slice(Math.max(0, players.length - 6)) : players;
  const maxOversPerBowler = Math.max(1, Math.floor(inningsState.oversPerInnings / 5));
  const maxLegalBalls = maxOversPerBowler * 6;

  const isEligible = (name) => {
    if (name === inningsState.lastOverBowler) return false;
    const stats = inningsState.bowlers?.[name];
    const bowled = stats?.legalBalls ?? 0;
    return bowled < maxLegalBalls;
  };

  let candidates = preferred.filter(isEligible);
  if (candidates.length === 0) {
    candidates = players.filter(isEligible);
  }
  // Last-resort fallback for tiny test squads (e.g. 2 players with 10 overs)
  if (candidates.length === 0) {
    candidates = players.filter((name) => name !== inningsState.lastOverBowler);
  }
  if (candidates.length === 0) {
    candidates = players;
  }

  return pickFrom(candidates, rng);
}

function sampleOutcome(rng, inningsState) {
  const roll = rng();

  // Slightly higher boundary & wicket rate in death overs (last 25%)
  const progress = inningsState.legalBalls / Math.max(1, inningsState.oversPerInnings * 6);
  const wicketCutoff = progress > 0.75 ? 0.065 : 0.048;

  if (roll < wicketCutoff) {
    const kindRoll = rng();
    let kind = 'caught';
    if (kindRoll < 0.22) kind = 'bowled';
    else if (kindRoll < 0.64) kind = 'caught';
    else if (kindRoll < 0.78) kind = 'lbw';
    else if (kindRoll < 0.90) kind = 'runout';
    else if (kindRoll < 0.97) kind = 'stumped';
    else kind = 'hitwicket';

    const fielders = inningsState.bowlingTeam?.players ?? [];
    const needsFielder = kind === 'caught' || kind === 'runout' || kind === 'stumped';
    const fielder = needsFielder ? pickFrom(fielders, rng) : null;
    const playerOut =
      kind === 'runout' && inningsState.nonStriker && rng() < 0.35
        ? inningsState.nonStriker
        : inningsState.striker;

    return {
      legal: true,
      runsBat: 0,
      extras: { type: 'none', runs: 0 },
      wicket: { kind, playerOut, fielder },
    };
  }

  // Extras (~6% of deliveries)
  if (roll < wicketCutoff + 0.032) {
    return {
      legal: false,
      runsBat: 0,
      extras: { type: 'wide', runs: rng() < 0.85 ? 1 : 2 },
      wicket: null,
    };
  }
  if (roll < wicketCutoff + 0.045) {
    const batOnNb = rng() < 0.45 ? 0 : rng() < 0.75 ? 1 : rng() < 0.92 ? 4 : 6;
    return {
      legal: false,
      runsBat: batOnNb,
      extras: { type: 'noball', runs: 1 },
      wicket: null,
    };
  }
  if (roll < wicketCutoff + 0.053) {
    return {
      legal: true,
      runsBat: 0,
      extras: { type: 'bye', runs: rng() < 0.8 ? 1 : 2 },
      wicket: null,
    };
  }
  if (roll < wicketCutoff + 0.061) {
    return {
      legal: true,
      runsBat: 0,
      extras: { type: 'legbye', runs: rng() < 0.8 ? 1 : 2 },
      wicket: null,
    };
  }

  // Normal legal ball off the bat
  const batRoll = rng();
  let runsBat = 0;
  if (batRoll < 0.34) runsBat = 0;
  else if (batRoll < 0.68) runsBat = 1;
  else if (batRoll < 0.79) runsBat = 2;
  else if (batRoll < 0.81) runsBat = 3;
  else if (batRoll < 0.93) runsBat = 4;
  else runsBat = 6;

  return {
    legal: true,
    runsBat,
    extras: { type: 'none', runs: 0 },
    wicket: null,
  };
}

/**
 * Generate the next ball and resulting next match state purely from current matchState.
 * If the match is completed, rolls over smoothly to cycle + 1 (innings 1 over 1) with zero pause.
 *
 * @param {object} matchState
 * @param {() => number} [rng]
 * @returns {{ ball: object, nextState: object, events: object }}
 */
export function generateNextBall(matchState, rng = Math.random) {
  let workingState = matchState;
  let cycleRolledOver = false;

  if (workingState.completed) {
    const nextCycle = (workingState.cycle ?? 1) + 1;
    workingState = createInitialMatchState(
      {
        matchId: workingState.matchId,
        title: workingState.title,
        teams: workingState.teams,
        oversPerInnings: workingState.oversPerInnings,
        cycle: nextCycle,
      },
      nextCycle
    );
    workingState = { ...workingState, lastSeq: matchState.lastSeq ?? 0 };
    cycleRolledOver = true;
  }

  const inningsNum = workingState.currentInnings;
  const inningsState = workingState.innings[inningsNum];
  const bowler = selectBowler(inningsState, rng);
  const outcome = sampleOutcome(rng, inningsState);

  const over = inningsState.currentOver;
  const ballInOver = outcome.legal
    ? (inningsState.legalBalls % 6) + 1
    : inningsState.legalBalls % 6;

  const seq = (workingState.lastSeq ?? 0) + 1;

  const draftBall = {
    matchId: workingState.matchId,
    seq,
    cycle: workingState.cycle,
    innings: inningsNum,
    over,
    ballInOver,
    legal: outcome.legal,
    striker: inningsState.striker,
    nonStriker: inningsState.nonStriker,
    bowler,
    runsBat: outcome.runsBat,
    extras: outcome.extras,
    wicket: outcome.wicket,
    ts: new Date(),
  };

  const nextState = applyBall(workingState, draftBall);
  const updatedInnings = nextState.innings[inningsNum];
  const score = extractScoreSnapshot(updatedInnings);

  const ball = {
    ...draftBall,
    score,
    commentary: '',
  };

  const overEnded =
    (outcome.legal && updatedInnings.legalBalls > 0 && updatedInnings.legalBalls % 6 === 0) ||
    updatedInnings.completed;
  const overStarted = !inningsState.startedOvers?.[over];
  const inningsEnded = updatedInnings.completed;

  return {
    ball,
    nextState,
    events: {
      cycleRolledOver,
      overStarted,
      overEnded,
      inningsEnded,
      matchEnded: nextState.completed,
    },
  };
}
