import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { setLlmClientForTest } from '../../src/ai/llm.js';
import { generateCommentary, templateCommentary } from '../../src/ai/commentary.js';
import { moderateMessage } from '../../src/ai/moderation.js';
import { askMatch, keywordRouteQuestion } from '../../src/ai/ask.js';
import { generateInningsSummary } from '../../src/ai/summary.js';
import {
  verifyBallPlayerNames,
  verifyNumbersAgainstAllowed,
} from '../../src/ai/verify.js';
import { Ball, Match } from '../../src/models/index.js';
import { DEMO_TEAMS } from '../../scripts/seed.js';
import { createInitialMatchState } from '@krikbuzz/shared/scoring.js';
import { createSeededRng, generateNextBall } from '../../src/simulator/engine.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

const sampleBall = {
  matchId: 'demo',
  seq: 1,
  cycle: 1,
  innings: 1,
  over: 1,
  ballInOver: 1,
  legal: true,
  striker: 'R. Sharma',
  nonStriker: 'I. Kishan',
  bowler: 'B. Kumar',
  runsBat: 4,
  extras: { type: 'none', runs: 0 },
  wicket: null,
  score: { runs: 4, wickets: 0, legalBalls: 1, overs: '0.1', runRate: '24.00', target: null },
};

const allPlayers = DEMO_TEAMS.flatMap((t) => t.players);

describe('AI layer (verification, commentary, moderation, ask, summary)', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    setLlmClientForTest(null);
  });

  afterEach(() => {
    setLlmClientForTest(null);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('verifies numbers and player names strictly', () => {
    expect(verifyNumbersAgainstAllowed('Score is 45/2 in 4.3 overs', [45, 2, '4.3'])).toBe(true);
    expect(verifyNumbersAgainstAllowed('Score is 46/2 in 4.3 overs', [45, 2, '4.3'])).toBe(false);

    expect(verifyBallPlayerNames('R. Sharma cracks B. Kumar for four!', sampleBall, allPlayers)).toBe(true);
    expect(verifyBallPlayerNames('V. Kohli cracks B. Kumar for four!', sampleBall, allPlayers)).toBe(false);
  });

  it('skips LLM commentary when no fans are connected and rejects hallucinated numbers/players', async () => {
    let called = 0;
    setLlmClientForTest(async () => {
      called += 1;
      return 'R. Sharma smashes B. Kumar for 4!';
    });

    const noFansLine = await generateCommentary(sampleBall, {
      hasConnectedFans: false,
      allPlayers,
    });
    expect(called).toBe(0);
    expect(noFansLine).toBe(templateCommentary(sampleBall));

    const validLine = await generateCommentary(sampleBall, {
      hasConnectedFans: true,
      allPlayers,
    });
    expect(called).toBe(1);
    expect(validLine).toBe('R. Sharma smashes B. Kumar for 4!');

    // Hallucinated number -> falls back to template
    setLlmClientForTest(async () => 'R. Sharma hits 6 off B. Kumar to reach 99!');
    const hallucinatedNum = await generateCommentary(sampleBall, {
      hasConnectedFans: true,
      allPlayers,
    });
    expect(hallucinatedNum).toBe(templateCommentary(sampleBall));

    // Hallucinated player -> falls back to template
    setLlmClientForTest(async () => 'V. Kohli drives B. Kumar for 4!');
    const hallucinatedPlayer = await generateCommentary(sampleBall, {
      hasConnectedFans: true,
      allPlayers,
    });
    expect(hallucinatedPlayer).toBe(templateCommentary(sampleBall));
  });

  it('moderates English, Hindi, and Hinglish locally and falls back cleanly on LLM timeout', async () => {
    expect((await moderateMessage('Great shot by Rohit!')).allowed).toBe(true);
    expect((await moderateMessage('You are an asshole')).allowed).toBe(false);
    expect((await moderateMessage('kya chutiya bowling hai')).allowed).toBe(false);
    expect((await moderateMessage('बहनचोद')).allowed).toBe(false);

    // LLM blocks a subtle toxic message
    setLlmClientForTest(async () => JSON.stringify({ allowed: false, reason: 'Harassment' }));
    const llmBlocked = await moderateMessage('go away loser nobody likes you');
    expect(llmBlocked.allowed).toBe(false);

    // LLM failure falls back to local blocklist result (allowed: true)
    setLlmClientForTest(async () => {
      throw new Error('upstream down');
    });
    const fallbackAllowed = await moderateMessage('Come on Mumbai!');
    expect(fallbackAllowed.allowed).toBe(true);
  });

  it('grounds Ask the match in stored current-cycle balls and rejects invented LLM numbers', async () => {
    const match = await Match.create({
      matchId: 'demo',
      title: 'Mumbai Mavericks vs Bengaluru Blasters',
      teams: DEMO_TEAMS,
      status: 'live',
      oversPerInnings: 5,
      cycle: 1,
      lastSeq: 0,
    });

    let state = createInitialMatchState(match);
    const rng = createSeededRng(7);
    const createdBalls = [];
    for (let i = 0; i < 12; i++) {
      const step = generateNextBall(state, rng);
      createdBalls.push(step.ball);
      state = step.nextState;
    }
    await Ball.insertMany(createdBalls);

    // Keyword fallback (no LLM configured)
    const scoreRes = await askMatch({ matchId: 'demo', question: 'What is the current score?' });
    expect(scoreRes.answer).toContain(`${state.innings[1].runs}/${state.innings[1].wickets}`);

    const unsupportedRes = await askMatch({
      matchId: 'demo',
      question: 'Who will win the 2030 World Cup?',
    });
    expect(unsupportedRes.answer).toMatch(/cannot answer/i);

    expect(unsupportedRes.grounded).toBe(false);
    expect(scoreRes.grounded).toBe(true);

    // "Who is playing" names exactly the people in the live state
    const inn = state.innings[1];
    const checkPlaying = (res) => {
      expect(res.grounded).toBe(true);
      expect(res.answer).toContain(inn.battingTeam.name);
      expect(res.answer).toContain(`${inn.striker} (${inn.batters[inn.striker].runs} off`);
      expect(res.answer).toContain(inn.nonStriker);
      expect(res.answer).toContain(inn.currentBowler);
    };
    checkPlaying(await askMatch({ matchId: 'demo', question: 'who is playing rn' }));

    const squads = await askMatch({ matchId: 'demo', question: 'show me the playing 11' });
    for (const player of allPlayers) expect(squads.answer).toContain(player);

    // Still answered when the LLM router wrongly gives up
    setLlmClientForTest(async () => JSON.stringify({ query: 'unsupported', args: {} }));
    checkPlaying(await askMatch({ matchId: 'demo', question: 'who is playing rn' }));

    // Fake LLM returns valid query route, then invents wrong number during phrasing -> template fallback!
    let stage = 0;
    setLlmClientForTest(async () => {
      stage += 1;
      if (stage === 1) return JSON.stringify({ query: 'score', args: {} });
      return 'Mumbai Mavericks are 999/0 in 2.0 overs!';
    });

    const guardedRes = await askMatch({ matchId: 'demo', question: 'Score please?' });
    expect(guardedRes.answer).toContain(`${state.innings[1].runs}/${state.innings[1].wickets}`);
    expect(guardedRes.answer).not.toContain('999');
  });

  it('routes casual questions by keyword', () => {
    const route = (q) => keywordRouteQuestion(q, allPlayers).query;
    expect(route('whos batting')).toBe('now_playing');
    expect(route('Who is on strike?')).toBe('now_playing');
    expect(route('which teams are playing')).toBe('now_playing');
    expect(route('team list')).toBe('squads');
    expect(route('Who is the top wicket-taker?')).toBe('top_wicket_taker');
    expect(route('Who is the top scorer?')).toBe('top_scorer');
    expect(route('How is R. Sharma batting?')).toBe('player_batting');
    expect(route("What is Sharma's batting strike rate?")).toBe('player_batting');
    expect(route('Who was bowling over 5?')).toBe('over_summary');
    expect(route('Who is playing better?')).toBe('unsupported');
    expect(route('What happened in over 3?')).toBe('over_summary');
    expect(route('Who will win the 2030 World Cup?')).toBe('unsupported');
  });

  it('builds innings summary with verified numbers and falls back on mismatch', async () => {
    const match = { matchId: 'demo', teams: DEMO_TEAMS, oversPerInnings: 2, cycle: 1 };
    let state = createInitialMatchState(match);
    const rng = createSeededRng(11);
    while (!state.innings[1].completed) {
      state = generateNextBall(state, rng).nextState;
    }

    setLlmClientForTest(async () => 'They scored 777 runs in 50 overs!');
    const summary = await generateInningsSummary({
      innings: 1,
      inningsState: state.innings[1],
    });
    expect(summary.innings).toBe(1);
    expect(summary.summary).toContain(`${state.innings[1].runs}/${state.innings[1].wickets}`);
    expect(summary.summary).not.toContain('777');
    expect(summary.highlights.length).toBeGreaterThanOrEqual(2);
  });
});
