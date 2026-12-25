import { WICKETS_ALLOWED, eligibleBowlers } from '@krikbuzz/shared/scoring.js';
import { AppError } from '../errors.js';

const NEEDS_FIELDER = new Set(['caught', 'stumped']);

function reject(message) {
  throw new AppError(400, 'INVALID_BALL', message);
}

/**
 * Check a scorer's delivery against the current match state and return the
 * `{ bowler, outcome }` that the ball builder expects.
 *
 * @param {object} matchState
 * @param {{ bowler: string, type: string, runs: number, wicket: object | null }} delivery
 *   `runs` means runs off the bat, except for byes and leg-byes (runs taken) and
 *   wides (runs taken on top of the one-run penalty).
 */
export function validateDelivery(matchState, { bowler, type, runs, wicket }) {
  if (matchState.completed) {
    throw new AppError(409, 'MATCH_COMPLETED', 'This match has finished');
  }
  const innings = matchState.innings[matchState.currentInnings];

  if (!eligibleBowlers(innings).includes(bowler)) {
    reject(`${bowler} cannot bowl this ball`);
  }
  if ((type === 'bye' || type === 'legbye') && runs < 1) {
    reject('Byes and leg-byes need at least 1 run');
  }

  let recordedWicket = null;
  if (wicket) {
    if (!WICKETS_ALLOWED[type].includes(wicket.kind)) {
      reject(`A batter cannot be out ${wicket.kind} on this kind of ball`);
    }
    if (wicket.kind !== 'runout' && runs > 0) {
      reject('Runs can only be added to a run-out');
    }
    if (wicket.kind !== 'runout' && wicket.out === 'nonStriker') {
      reject('The non-striker can only be run out');
    }
    const fielder = wicket.fielder ?? null;
    if (NEEDS_FIELDER.has(wicket.kind) && !fielder) {
      reject('Choose the fielder');
    }
    if (fielder && !innings.bowlingTeam.players.includes(fielder)) {
      reject(`${fielder} is not in the fielding team`);
    }
    recordedWicket = {
      kind: wicket.kind,
      playerOut: wicket.out === 'nonStriker' ? innings.nonStriker : innings.striker,
      fielder,
    };
  }

  const extraRuns = { none: 0, wide: 1 + runs, noball: 1, bye: runs, legbye: runs }[type];
  return {
    bowler,
    outcome: {
      legal: type !== 'wide' && type !== 'noball',
      runsBat: type === 'none' || type === 'noball' ? runs : 0,
      extras: { type, runs: extraRuns },
      wicket: recordedWicket,
    },
  };
}
