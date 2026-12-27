import { describe, expect, it } from 'vitest';
import {
  compareChase,
  getKeyMoments,
  getPerformers,
  getRunProgress,
  suggestQuestions,
} from '@krikbuzz/shared/insights.js';
import { applyBall, createInitialMatchState } from '@krikbuzz/shared/scoring.js';
import { keywordRouteQuestion } from '../../src/ai/ask.js';
import { createSeededRng, generateNextBall } from '../../src/simulator/engine.js';

const team = (name, shortName) => ({
  name,
  shortName,
  players: Array.from({ length: 11 }, (_, i) => `${shortName} Player${String.fromCharCode(65 + i)}`),
});
const teams = [team('Alpha', 'ALP'), team('Beta', 'BET')];

function play(seed, until) {
  const rng = createSeededRng(seed);
  let state = createInitialMatchState({ matchId: 't', teams, oversPerInnings: 5 });
  const balls = [];
  const states = [state];
  while (!until(state)) {
    const step = generateNextBall(state, rng);
    const ball = { ...step.ball, seq: balls.length + 1 };
    balls.push(ball);
    state = applyBall(state, ball);
    states.push(state);
  }
  return { state, balls, states };
}

describe('match insights', () => {
  it('ends each running total on the innings score, at every ball', () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      for (const state of play(seed, (s) => s.completed).states) {
        for (const inn of [state.innings[1], state.innings[2]].filter(Boolean)) {
          const points = getRunProgress(inn);
          expect(points.at(-1)).toMatchObject({ runs: inn.runs, wickets: inn.wickets });
          expect(points.at(-1).over).toBeCloseTo(inn.legalBalls / 6);
        }
      }
    }
  });

  it('compares the chase at the same complete over, and only once there is one', () => {
    expect(compareChase(play(3, (s) => s.innings[1].legalBalls >= 8).state)).toBeNull();
    const { state } = play(3, (s) => (s.innings[2]?.legalBalls ?? 0) >= 14);
    const chase = compareChase(state);
    const sum = (inn) => inn.overHistory.slice(0, 2).reduce((n, o) => n + o.runs, 0);
    expect(chase.overs).toBe(2);
    expect(chase.lead).toBe(sum(state.innings[2]) - sum(state.innings[1]));
  });

  it('finds performers, and none before a ball is bowled', () => {
    expect(getPerformers(createInitialMatchState({ teams }))).toEqual({
      topScorer: null,
      bestBowler: null,
      mostBoundaries: null,
    });
    const { state } = play(5, (s) => s.completed);
    const runs = [1, 2].flatMap((n) => Object.values(state.innings[n].batters).map((b) => b.runs));
    expect(getPerformers(state).topScorer.runs).toBe(Math.max(...runs));
  });

  it('lists only wickets and boundaries, newest first', () => {
    const { balls } = play(5, (s) => s.completed);
    const seqs = getKeyMoments(balls, 1000).map((m) => m.seq);
    const expected = balls.filter((b) => b.wicket || [4, 6].includes(b.runsBat)).map((b) => b.seq);
    expect(seqs).toEqual(expected.reverse());
    expect(getKeyMoments(balls, 3)).toHaveLength(3);
  });

  it('only suggests questions the keyword router can answer', () => {
    const players = teams.flatMap((t) => t.players);
    for (const state of play(7, (s) => s.completed).states) {
      for (const question of suggestQuestions(state)) {
        expect(keywordRouteQuestion(question, players).query, question).not.toBe('unsupported');
      }
    }
  });
});
