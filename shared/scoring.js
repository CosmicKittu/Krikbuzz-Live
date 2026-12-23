/**
 * Pure cricket scoring engine shared by server and client.
 * Full ball-by-ball cricket rules are implemented in Step 2 of the build plan.
 */

export function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function createInitialInningsState({
  innings = 1,
  battingTeam,
  bowlingTeam,
  oversPerInnings = 20,
  target = null,
}) {
  return {
    innings,
    battingTeam,
    bowlingTeam,
    oversPerInnings,
    target,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: '0.00',
    extras: { wide: 0, noball: 0, bye: 0, legbye: 0, total: 0 },
    striker: battingTeam?.players?.[0] ?? null,
    nonStriker: battingTeam?.players?.[1] ?? null,
    nextBatterIndex: 2,
    currentBowler: null,
    lastOverBowler: null,
    batters: {},
    bowlers: {},
    completed: false,
    endReason: null,
  };
}

/**
 * Pure reducer placeholder: applies a ball to the current innings state.
 * @param {object} state
 * @param {object} ball
 * @returns {object}
 */
export function applyBall(state, ball) {
  if (!state || !ball) {
    throw new Error('applyBall requires both state and ball');
  }
  const extraRuns = ball.extras?.runs ?? 0;
  const runsBat = ball.runsBat ?? 0;
  const isLegal = ball.legal !== false && ball.extras?.type !== 'wide' && ball.extras?.type !== 'noball';
  const legalBalls = state.legalBalls + (isLegal ? 1 : 0);
  const runs = state.runs + runsBat + extraRuns;
  const wickets = state.wickets + (ball.wicket ? 1 : 0);

  return {
    ...state,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
  };
}
