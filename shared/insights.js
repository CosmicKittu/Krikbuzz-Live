/**
 * Read-only views over match state from `scoring.js`. Nothing here scores a ball:
 * every figure is taken from an innings state or its over history.
 */

function bestBy(items, compare) {
  return items.reduce((best, item) => (best === null || compare(item, best) > 0 ? item : best), null);
}

/** Top scorer, best bowling and most boundaries across both innings. Each is null until earned. */
export function getPerformers(matchState) {
  const innings = [matchState?.innings?.[1], matchState?.innings?.[2]].filter(Boolean);
  const batters = innings.flatMap((inn) =>
    Object.values(inn.batters).map((b) => ({
      ...b,
      team: inn.battingTeam?.shortName,
      boundaries: b.fours + b.sixes,
    }))
  );
  const bowlers = innings.flatMap((inn) =>
    Object.values(inn.bowlers).map((b) => ({ ...b, team: inn.bowlingTeam?.shortName }))
  );

  return {
    topScorer: bestBy(
      batters.filter((b) => b.runs > 0),
      (a, b) => a.runs - b.runs || b.balls - a.balls
    ),
    bestBowler: bestBy(
      bowlers.filter((b) => b.wickets > 0),
      (a, b) => a.wickets - b.wickets || b.runs - a.runs
    ),
    mostBoundaries: bestBy(
      batters.filter((b) => b.boundaries > 0),
      (a, b) => a.boundaries - b.boundaries || a.sixes - b.sixes || a.runs - b.runs
    ),
  };
}

/** Wickets, sixes and fours, newest first. */
export function getKeyMoments(balls, limit = 8) {
  const moments = [];
  for (let i = balls.length - 1; i >= 0 && moments.length < limit; i -= 1) {
    const ball = balls[i];
    let kind = null;
    if (ball.wicket) kind = 'wicket';
    else if (ball.runsBat === 6) kind = 'six';
    else if (ball.runsBat === 4) kind = 'four';
    if (kind) {
      moments.push({
        seq: ball.seq,
        innings: ball.innings,
        kind,
        player: ball.wicket ? ball.wicket.playerOut || ball.striker : ball.striker,
        overs: `${Math.max(0, ball.over - 1)}.${ball.ballInOver}`,
      });
    }
  }
  return moments;
}

/** Running total after each over, from 0. The over being bowled ends the line at its latest ball. */
export function getRunProgress(innings) {
  if (!innings) return [];
  const points = [{ over: 0, runs: 0, wickets: 0, wicketsInOver: 0 }];
  for (const o of innings.overHistory) {
    const prev = points[points.length - 1];
    points.push({
      over: o.completed ? o.over : innings.legalBalls / 6,
      runs: prev.runs + o.runs,
      wickets: prev.wickets + o.wickets,
      wicketsInOver: o.wickets,
    });
  }
  if (!innings.completed && innings.currentOverBalls.length > 0) {
    points.push({
      over: innings.legalBalls / 6,
      runs: innings.runs,
      wickets: innings.wickets,
      wicketsInOver: innings.currentOverWickets,
      live: true,
    });
  }
  return points;
}

/** The two innings after the same number of complete overs, or null before the chase has one. */
export function compareChase(matchState) {
  const first = matchState?.innings?.[1];
  const second = matchState?.innings?.[2];
  const overs = (second?.overHistory ?? []).filter((o) => o.completed).length;
  if (!first?.completed || overs === 0) return null;

  const at = (innings) =>
    getRunProgress(innings)
      .filter((p) => p.over <= overs)
      .at(-1);
  const a = at(first);
  const b = at(second);
  return {
    overs,
    first: { runs: a.runs, wickets: a.wickets },
    second: { runs: b.runs, wickets: b.wickets },
    lead: b.runs - a.runs,
  };
}

/** Questions "Ask the match" can answer, picked for the current state of play. */
export function suggestQuestions(matchState) {
  const current = matchState?.innings?.[matchState.currentInnings];
  const first = matchState?.innings?.[1];
  if (!current || !first || first.startedOvers?.[1] !== true) {
    return ['Show me the team list', 'Who is playing right now?'];
  }
  const questions = [];
  if (!matchState.completed) questions.push('Who is playing right now?');
  if (matchState.currentInnings === 2 && !matchState.completed) {
    questions.push('How many runs are needed to win?');
  }
  const lastOver = current.overHistory.at(-1);
  if (lastOver) {
    questions.push(`What happened in over ${lastOver.over} of innings ${current.innings}?`);
  }
  if (current.fallOfWickets.length > 0) questions.push('What was the last wicket?');
  const { topScorer, bestBowler } = getPerformers(matchState);
  if (topScorer) questions.push(`How many runs has ${topScorer.name} scored?`);
  if (bestBowler) questions.push(`What are the bowling figures of ${bestBowler.name}?`);
  questions.push('What is the current run rate?');
  return questions.slice(0, 6);
}
