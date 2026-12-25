/**
 * Pure cricket scoring engine shared by server and client.
 * All scoring, strike rotation, extras, wickets, run rates, and over transitions live here.
 */

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls || 0));
  const completed = Math.floor(safeBalls / 6);
  const rem = safeBalls % 6;
  return `${completed}.${rem}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function calculateStrikeRate(runs, balls) {
  if (!balls || balls <= 0) return '0.00';
  return ((runs * 100) / balls).toFixed(2);
}

export function calculateEconomy(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function formatDismissal(wicket, bowler) {
  if (!wicket) return 'not out';
  switch (wicket.kind) {
    case 'bowled':
      return `b ${bowler}`;
    case 'caught':
      return wicket.fielder ? `c ${wicket.fielder} b ${bowler}` : `c & b ${bowler}`;
    case 'lbw':
      return `lbw b ${bowler}`;
    case 'stumped':
      return wicket.fielder ? `st ${wicket.fielder} b ${bowler}` : `st b ${bowler}`;
    case 'runout':
      return wicket.fielder ? `run out (${wicket.fielder})` : 'run out';
    case 'hitwicket':
      return `hit wicket b ${bowler}`;
    default:
      return `${wicket.kind} b ${bowler}`;
  }
}

function createBatterEntry(name) {
  return {
    name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: '0.00',
    out: false,
    dismissal: 'not out',
  };
}

function createBowlerEntry(name) {
  return {
    name,
    legalBalls: 0,
    overs: '0.0',
    maidens: 0,
    runs: 0,
    wickets: 0,
    economy: '0.00',
  };
}

export function createInitialInningsState({
  innings = 1,
  battingTeam,
  bowlingTeam,
  oversPerInnings = 20,
  target = null,
}) {
  const opener1 = battingTeam?.players?.[0] ?? null;
  const opener2 = battingTeam?.players?.[1] ?? null;
  const batters = {};
  const battingOrder = [];
  if (opener1) {
    batters[opener1] = createBatterEntry(opener1);
    battingOrder.push(opener1);
  }
  if (opener2) {
    batters[opener2] = createBatterEntry(opener2);
    battingOrder.push(opener2);
  }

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
    requiredRunRate: target !== null ? calculateRunRate(target, oversPerInnings * 6) : null,
    extras: { wide: 0, noball: 0, bye: 0, legbye: 0, total: 0 },
    striker: opener1,
    nonStriker: opener2,
    nextBatterIndex: 2,
    currentOver: 1,
    ballInOver: 0,
    currentOverRuns: 0,
    currentOverBowlerRuns: 0,
    currentOverWickets: 0,
    currentOverBalls: [],
    currentBowler: null,
    lastOverBowler: null,
    startedOvers: {},
    overHistory: [],
    fallOfWickets: [],
    batters,
    battingOrder,
    bowlers: {},
    bowlingOrder: [],
    completed: false,
    endReason: null,
  };
}

export function createInitialMatchState(match, cycleOverride) {
  const teams = match.teams || [];
  const oversPerInnings = match.oversPerInnings ?? 20;
  const cycle = cycleOverride ?? match.cycle ?? 1;
  const teamA = teams[0] ?? { name: 'Team A', shortName: 'TMA', players: [] };
  const teamB = teams[1] ?? { name: 'Team B', shortName: 'TMB', players: [] };

  return {
    matchId: match.matchId,
    title: match.title ?? `${teamA.name} vs ${teamB.name}`,
    teams: [teamA, teamB],
    oversPerInnings,
    cycle,
    lastSeq: 0,
    currentInnings: 1,
    innings: {
      1: createInitialInningsState({
        innings: 1,
        battingTeam: teamA,
        bowlingTeam: teamB,
        oversPerInnings,
        target: null,
      }),
      2: null,
    },
    completed: false,
    result: null,
  };
}

function isMatchState(state) {
  return Boolean(state && typeof state.innings === 'object' && state.innings !== null);
}

function applyBallToInnings(state, ball) {
  const extraType = ball.extras?.type ?? 'none';
  const extraRuns = ball.extras?.runs ?? 0;
  const runsBat = ball.runsBat ?? 0;
  const isWide = extraType === 'wide';
  const isNoBall = extraType === 'noball';
  const isBye = extraType === 'bye';
  const isLegBye = extraType === 'legbye';
  const isLegal = !isWide && !isNoBall && ball.legal !== false;

  const strikerName = ball.striker ?? state.striker;
  const nonStrikerName = ball.nonStriker ?? state.nonStriker;
  const bowlerName = ball.bowler ?? state.currentBowler;

  const totalBallRuns = runsBat + extraRuns;
  const runs = state.runs + totalBallRuns;
  const legalBalls = state.legalBalls + (isLegal ? 1 : 0);
  const wickets = state.wickets + (ball.wicket ? 1 : 0);

  // Extras breakdown
  const extras = {
    ...state.extras,
    total: state.extras.total + extraRuns,
  };
  if (extraType !== 'none' && extraType in extras) {
    extras[extraType] = (extras[extraType] ?? 0) + extraRuns;
  }

  // Batters update (wides are not balls faced; no-balls are; byes/legbyes do not credit batter runs)
  const batters = { ...state.batters };
  const battingOrder = [...(state.battingOrder ?? Object.keys(batters))];

  if (strikerName && !batters[strikerName]) {
    batters[strikerName] = createBatterEntry(strikerName);
    battingOrder.push(strikerName);
  }
  if (nonStrikerName && !batters[nonStrikerName]) {
    batters[nonStrikerName] = createBatterEntry(nonStrikerName);
    battingOrder.push(nonStrikerName);
  }

  if (strikerName) {
    const prevBatter = batters[strikerName];
    const nextBatterRuns = prevBatter.runs + runsBat;
    const nextBatterBalls = prevBatter.balls + (isWide ? 0 : 1);
    batters[strikerName] = {
      ...prevBatter,
      runs: nextBatterRuns,
      balls: nextBatterBalls,
      fours: prevBatter.fours + (runsBat === 4 ? 1 : 0),
      sixes: prevBatter.sixes + (runsBat === 6 ? 1 : 0),
      strikeRate: calculateStrikeRate(nextBatterRuns, nextBatterBalls),
    };
  }

  // Bowlers update (byes & leg-byes do not count against bowler; wides & no-balls do; run-outs do not credit bowler)
  const bowlers = { ...state.bowlers };
  const bowlingOrder = [...(state.bowlingOrder ?? Object.keys(bowlers))];
  const bowlerRunsOnBall = runsBat + (isWide || isNoBall ? extraRuns : 0);
  const bowlerCreditedWicket = Boolean(ball.wicket && ball.wicket.kind !== 'runout');

  const overIndexBeforeBall = Math.floor(state.legalBalls / 6) + 1;
  const overNumber = ball.over ?? overIndexBeforeBall;
  const isOverComplete = isLegal && legalBalls > 0 && legalBalls % 6 === 0;

  const currentOverRuns = state.currentOverRuns + totalBallRuns;
  const currentOverBowlerRuns = state.currentOverBowlerRuns + bowlerRunsOnBall;
  const currentOverWickets = state.currentOverWickets + (ball.wicket ? 1 : 0);

  if (bowlerName) {
    const prevBowler = bowlers[bowlerName] ?? createBowlerEntry(bowlerName);
    if (!bowlers[bowlerName]) {
      bowlingOrder.push(bowlerName);
    }
    const nextBowlerLegalBalls = prevBowler.legalBalls + (isLegal ? 1 : 0);
    const nextBowlerRuns = prevBowler.runs + bowlerRunsOnBall;
    const nextBowlerWickets = prevBowler.wickets + (bowlerCreditedWicket ? 1 : 0);
    const nextBowlerMaidens =
      prevBowler.maidens + (isOverComplete && currentOverBowlerRuns === 0 ? 1 : 0);

    bowlers[bowlerName] = {
      ...prevBowler,
      legalBalls: nextBowlerLegalBalls,
      overs: formatOvers(nextBowlerLegalBalls),
      maidens: nextBowlerMaidens,
      runs: nextBowlerRuns,
      wickets: nextBowlerWickets,
      economy: calculateEconomy(nextBowlerRuns, nextBowlerLegalBalls),
    };
  }

  // Strike rotation & wickets
  let nextStriker = strikerName;
  let nextNonStriker = nonStrikerName;
  let nextBatterIndex = state.nextBatterIndex;
  const fallOfWickets = [...(state.fallOfWickets ?? [])];

  // Runs physically run between wickets
  let runsRun = 0;
  if (isWide) {
    runsRun = Math.max(0, extraRuns - 1);
  } else if (isNoBall) {
    runsRun = runsBat;
  } else if (isBye || isLegBye) {
    runsRun = extraRuns;
  } else {
    runsRun = runsBat;
  }

  if (runsRun % 2 === 1) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  if (ball.wicket) {
    const outName = ball.wicket.playerOut || strikerName;
    if (outName) {
      const prevOut = batters[outName] ?? createBatterEntry(outName);
      if (!batters[outName]) {
        battingOrder.push(outName);
      }
      batters[outName] = {
        ...prevOut,
        out: true,
        dismissal: formatDismissal(ball.wicket, bowlerName),
      };
    }

    fallOfWickets.push({
      wicketNumber: wickets,
      runs,
      overs: formatOvers(legalBalls),
      playerOut: outName,
      kind: ball.wicket.kind,
      bowler: bowlerName,
    });

    const players = state.battingTeam?.players ?? [];
    let incoming = null;
    while (nextBatterIndex < players.length) {
      const candidate = players[nextBatterIndex];
      nextBatterIndex += 1;
      if (candidate !== nextStriker && candidate !== nextNonStriker && !batters[candidate]?.out) {
        incoming = candidate;
        break;
      }
    }

    if (incoming && !batters[incoming]) {
      batters[incoming] = createBatterEntry(incoming);
      battingOrder.push(incoming);
    }

    if (outName === nextNonStriker) {
      nextNonStriker = wickets < 10 ? incoming : null;
    } else {
      nextStriker = wickets < 10 ? incoming : null;
    }
  }

  // Innings end checks
  const maxLegalBalls = state.oversPerInnings * 6;
  let completed = false;
  let endReason = null;
  if (state.target !== null && runs >= state.target) {
    completed = true;
    endReason = 'target_chased';
  } else if (wickets >= 10) {
    completed = true;
    endReason = 'all_out';
  } else if (legalBalls >= maxLegalBalls) {
    completed = true;
    endReason = 'overs_complete';
  }

  // End-of-over strike rotation and over history
  const overHistory = [...(state.overHistory ?? [])];
  const startedOvers = { ...(state.startedOvers ?? {}), [overNumber]: true };
  let lastOverBowler = state.lastOverBowler;
  let nextCurrentOver = overNumber;
  let nextBallInOver = legalBalls % 6;
  let nextOverRuns = currentOverRuns;
  let nextOverBowlerRuns = currentOverBowlerRuns;
  let nextOverWickets = currentOverWickets;
  let currentOverBalls = [...(state.currentOverBalls ?? []), formatBallBadge(ball)];

  if (isOverComplete || completed) {
    overHistory.push({
      over: overNumber,
      runs: currentOverRuns,
      wickets: currentOverWickets,
      bowler: bowlerName,
      completed: isOverComplete,
    });
  }

  if (isOverComplete) {
    if (!completed && nextStriker && nextNonStriker) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }
    lastOverBowler = bowlerName;
    nextCurrentOver = completed ? overNumber : overNumber + 1;
    nextBallInOver = 0;
    nextOverRuns = 0;
    nextOverBowlerRuns = 0;
    nextOverWickets = 0;
    currentOverBalls = [];
  }

  const remainingBalls = Math.max(0, maxLegalBalls - legalBalls);
  const runsNeeded = state.target !== null ? Math.max(0, state.target - runs) : null;
  const requiredRunRate =
    state.target !== null
      ? runsNeeded === 0
        ? '0.00'
        : remainingBalls > 0
          ? calculateRunRate(runsNeeded, remainingBalls)
          : '0.00'
      : null;

  return {
    ...state,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    requiredRunRate,
    extras,
    striker: nextStriker,
    nonStriker: nextNonStriker,
    nextBatterIndex,
    currentOver: nextCurrentOver,
    ballInOver: nextBallInOver,
    currentOverRuns: nextOverRuns,
    currentOverBowlerRuns: nextOverBowlerRuns,
    currentOverWickets: nextOverWickets,
    currentOverBalls,
    currentBowler: bowlerName,
    lastOverBowler,
    startedOvers,
    overHistory,
    fallOfWickets,
    batters,
    battingOrder,
    bowlers,
    bowlingOrder,
    completed,
    endReason,
  };
}

export function formatBallBadge(ball) {
  const extraType = ball.extras?.type ?? 'none';
  const extraRuns = ball.extras?.runs ?? 0;
  const runsBat = ball.runsBat ?? 0;
  if (ball.wicket) return 'W';
  if (extraType === 'wide') return extraRuns > 1 ? `${extraRuns}Wd` : 'Wd';
  if (extraType === 'noball') return runsBat > 0 ? `${runsBat}+Nb` : 'Nb';
  if (extraType === 'bye') return `${extraRuns}B`;
  if (extraType === 'legbye') return `${extraRuns}Lb`;
  return String(runsBat);
}

export function extractScoreSnapshot(inningsState) {
  return {
    runs: inningsState.runs,
    wickets: inningsState.wickets,
    legalBalls: inningsState.legalBalls,
    overs: inningsState.overs,
    runRate: inningsState.runRate,
    target: inningsState.target ?? null,
  };
}

export function computeMatchResult(innings1, innings2) {
  if (!innings1 || !innings2 || !innings2.completed) return null;
  const team1 = innings1.battingTeam?.name ?? 'Team 1';
  const team2 = innings2.battingTeam?.name ?? 'Team 2';
  if (innings2.runs > innings1.runs) {
    const wicketsRemaining = Math.max(1, 10 - innings2.wickets);
    return `${team2} won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? '' : 's'}`;
  }
  if (innings1.runs > innings2.runs) {
    const margin = innings1.runs - innings2.runs;
    return `${team1} won by ${margin} run${margin === 1 ? '' : 's'}`;
  }
  return 'Match tied';
}

function applyBallToMatch(matchState, ball) {
  // If a new cycle starts, reset match state for the new cycle while keeping teams/overs
  let baseState = matchState;
  if (ball.cycle !== undefined && ball.cycle !== matchState.cycle) {
    baseState = createInitialMatchState(
      {
        matchId: matchState.matchId,
        title: matchState.title,
        teams: matchState.teams,
        oversPerInnings: matchState.oversPerInnings,
        cycle: ball.cycle,
      },
      ball.cycle
    );
  }

  const inningsNum = ball.innings ?? baseState.currentInnings;
  let targetInningsState = baseState.innings[inningsNum];

  if (!targetInningsState) {
    const battingTeam = inningsNum === 1 ? baseState.teams[0] : baseState.teams[1];
    const bowlingTeam = inningsNum === 1 ? baseState.teams[1] : baseState.teams[0];
    const target = inningsNum === 2 && baseState.innings[1] ? baseState.innings[1].runs + 1 : null;
    targetInningsState = createInitialInningsState({
      innings: inningsNum,
      battingTeam,
      bowlingTeam,
      oversPerInnings: baseState.oversPerInnings,
      target,
    });
  }

  const updatedInnings = applyBallToInnings(targetInningsState, ball);
  const nextInningsMap = {
    ...baseState.innings,
    [inningsNum]: updatedInnings,
  };

  let currentInnings = inningsNum;
  let completed = false;
  let result = null;

  if (inningsNum === 1 && updatedInnings.completed) {
    currentInnings = 2;
    if (!nextInningsMap[2]) {
      nextInningsMap[2] = createInitialInningsState({
        innings: 2,
        battingTeam: baseState.teams[1],
        bowlingTeam: baseState.teams[0],
        oversPerInnings: baseState.oversPerInnings,
        target: updatedInnings.runs + 1,
      });
    }
  } else if (inningsNum === 2 && updatedInnings.completed) {
    completed = true;
    result = computeMatchResult(nextInningsMap[1], updatedInnings);
  }

  return {
    ...baseState,
    cycle: ball.cycle ?? baseState.cycle,
    lastSeq: ball.seq ?? baseState.lastSeq,
    currentInnings,
    innings: nextInningsMap,
    completed,
    result,
  };
}

/**
 * Pure reducer: applies a ball to either an innings state or a full match state.
 * @param {object} state
 * @param {object} ball
 * @returns {object}
 */
export function applyBall(state, ball) {
  if (!state || !ball) {
    throw new Error('applyBall requires both state and ball');
  }
  if (isMatchState(state)) {
    return applyBallToMatch(state, ball);
  }
  return applyBallToInnings(state, ball);
}

/**
 * Rebuild full match state from a Match document and its ordered balls for a cycle.
 */
export function rebuildMatchState(match, balls = []) {
  let state = createInitialMatchState(match, match.cycle);
  for (const ball of balls) {
    state = applyBall(state, ball);
  }
  if (match.lastSeq && match.lastSeq > state.lastSeq) {
    state = { ...state, lastSeq: match.lastSeq };
  }
  return state;
}

/**
 * Compute currently open prediction windows per agent.md section 9:
 * - Only the next over is open while the current over is being bowled.
 * - Innings 2 over 1 is open throughout innings 1 (since innings 1 can end early).
 * - An over locks as soon as its first ball (legal or not) is generated.
 */
export function getOpenPredictionWindows(matchState) {
  if (!matchState || matchState.completed) {
    return [];
  }

  const windows = [];
  const oversPerInnings = matchState.oversPerInnings;
  const activeInningsNum = matchState.currentInnings;
  const activeInnings = matchState.innings[activeInningsNum];

  if (!activeInnings) return windows;

  const hasBallsInActive =
    activeInnings.legalBalls > 0 || Object.keys(activeInnings.startedOvers ?? {}).length > 0;

  if (activeInningsNum === 1) {
    if (!hasBallsInActive) {
      // Before innings 1 over 1 starts, over 2 is next (over 1 cannot be predicted once cycle starts,
      // and if no ball has bowled yet we open over 1 only if not started, wait: agent.md says
      // "innings 1 over 1 of a new cycle cannot be predicted... Only the next over is open")
      if (oversPerInnings >= 2) {
        windows.push({ innings: 1, over: 2 });
      }
    } else {
      const nextOver = activeInnings.currentOver + (activeInnings.startedOvers?.[activeInnings.currentOver] ? 1 : 0);
      if (nextOver <= oversPerInnings && !activeInnings.startedOvers?.[nextOver]) {
        windows.push({ innings: 1, over: nextOver });
      }
    }
    // Innings 2 over 1 is open throughout innings 1
    const inn2Started = Boolean(matchState.innings[2]?.startedOvers?.[1]);
    if (!inn2Started) {
      windows.push({ innings: 2, over: 1 });
    }
  } else if (activeInningsNum === 2) {
    if (!hasBallsInActive) {
      windows.push({ innings: 2, over: 1 });
    } else {
      const nextOver = activeInnings.currentOver + (activeInnings.startedOvers?.[activeInnings.currentOver] ? 1 : 0);
      if (nextOver <= oversPerInnings && !activeInnings.startedOvers?.[nextOver]) {
        windows.push({ innings: 2, over: nextOver });
      }
    }
  }

  return windows;
}

/** Ways to be out on each kind of delivery (Laws 21, 22 and 23). */
export const WICKETS_ALLOWED = {
  none: ['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket'],
  wide: ['runout', 'stumped', 'hitwicket'],
  noball: ['runout'],
  bye: ['runout'],
  legbye: ['runout'],
};

/**
 * Bowlers allowed to bowl the next ball: the current bowler during an over, otherwise
 * anyone who did not bowl the last over and has overs left (one fifth of the innings).
 * Limits are relaxed only when a tiny squad leaves nobody eligible.
 */
export function eligibleBowlers(inningsState) {
  if (inningsState.startedOvers?.[inningsState.currentOver] && inningsState.currentBowler) {
    return [inningsState.currentBowler];
  }
  const players = inningsState.bowlingTeam?.players ?? [];
  const maxLegalBalls = Math.max(1, Math.floor(inningsState.oversPerInnings / 5)) * 6;
  const rested = players.filter((name) => name !== inningsState.lastOverBowler);
  const eligible = rested.filter(
    (name) => (inningsState.bowlers?.[name]?.legalBalls ?? 0) < maxLegalBalls
  );
  if (eligible.length > 0) return eligible;
  return rested.length > 0 ? rested : players;
}

export function isOverOpenForPrediction(matchState, innings, over) {
  return getOpenPredictionWindows(matchState).some(
    (w) => w.innings === innings && w.over === over
  );
}
