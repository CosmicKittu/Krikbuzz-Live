import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { config } from '../../src/config.js';
import { Ball, Match } from '../../src/models/index.js';
import { createBus } from '../../src/realtime/bus.js';
import { createSimulatorRunner } from '../../src/simulator/runner.js';
import { seedDatabase } from '../../scripts/seed.js';
import { seedSampleMatches } from '../../scripts/sampleMatches.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

const squad = (prefix) => Array.from({ length: 11 }, (_, i) => `${prefix} ${i + 1}`);
const newMatch = (overrides = {}) => ({
  teams: [
    { name: 'Alpha', shortName: 'alp', players: squad('A') },
    { name: 'Beta', shortName: 'bet', players: squad('B') },
  ],
  oversPerInnings: 1,
  ...overrides,
});

describe('Admin: creating and scoring matches', () => {
  let app;
  let simulator;
  let admin;
  let fan;

  beforeAll(connectTestDb);
  afterAll(async () => {
    simulator?.stopAll();
    await disconnectTestDb();
  });

  beforeEach(async () => {
    simulator?.stopAll();
    await clearTestDb();
    await seedDatabase();
    const bus = createBus();
    simulator = createSimulatorRunner({ bus, intervalMs: 60_000, seed: 5 });
    app = createApp({ bus, simulator });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: config.adminEmail, password: config.adminPassword });
    admin = `Bearer ${login.body.token}`;
    const signup = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'fan@example.com', password: 'password123', name: 'Fan' });
    fan = `Bearer ${signup.body.token}`;
  });

  const post = (path, body, token = admin) =>
    request(app).post(`/api/matches${path}`).set('Authorization', token).send(body);
  const ball = (body, id = 'alp-vs-bet') =>
    post(`/${id}/balls`, { bowler: 'B 11', type: 'none', runs: 0, ...body });

  it('requires an admin for every write', async () => {
    expect((await request(app).post('/api/matches').send(newMatch())).status).toBe(401);
    expect((await post('', newMatch(), fan)).status).toBe(403);
    expect((await post('/demo/balls', { bowler: 'x', runs: 0 }, fan)).status).toBe(403);
    const stop = await request(app).delete('/api/matches/demo/simulate').set('Authorization', fan);
    expect(stop.status).toBe(403);
  });

  it('creates matches with unique ids and rejects bad squads', async () => {
    const first = await post('', newMatch());
    expect(first.status).toBe(201);
    expect(first.body.match).toMatchObject({ matchId: 'alp-vs-bet', status: 'scheduled' });
    expect((await post('', newMatch())).body.match.matchId).toBe('alp-vs-bet-2');

    const short = newMatch();
    short.teams[0].players = squad('A').slice(0, 10);
    expect((await post('', short)).status).toBe(400);
    const shared = newMatch();
    shared.teams[1].players = squad('A');
    expect((await post('', shared)).status).toBe(400);
  });

  it('scores a full match by hand and closes it with a result', async () => {
    await post('', newMatch());

    // Innings 1: 1 wide+1, 4, single, bye, no-ball hit for 2, run-out with 1, two dots = 1+1+4+1+1+3+1
    const deliveries = [
      { type: 'wide', runs: 1 },
      { runs: 4 },
      { runs: 1 },
      { type: 'bye', runs: 1 },
      { type: 'noball', runs: 2 },
      { runs: 1, wicket: { kind: 'runout', out: 'nonStriker', fielder: 'B 3' } },
      { runs: 0 },
      { runs: 0 },
    ];
    for (const d of deliveries) expect((await ball(d)).status).toBe(201);

    let snap = (await request(app).get('/api/matches/alp-vs-bet')).body;
    expect(snap.match.status).toBe('live');
    expect(snap.scorecard.innings[1]).toMatchObject({ runs: 12, wickets: 1, overs: '1.0', completed: true });
    expect(snap.scorecard.innings[2].target).toBe(13);

    // Innings 2: Beta chase 13
    for (const runs of [6, 6]) {
      const res = await ball({ bowler: 'A 11', runs });
      expect(res.body.completed).toBe(false);
    }
    const last = await ball({ bowler: 'A 11', runs: 1 });
    expect(last.body).toMatchObject({ completed: true, result: 'Beta won by 10 wickets' });

    snap = (await request(app).get('/api/matches/alp-vs-bet')).body;
    expect(snap.match.status).toBe('completed');
    expect((await ball({ bowler: 'A 11' })).body.error.code).toBe('MATCH_COMPLETED');

    const list = (await request(app).get('/api/matches')).body.matches;
    expect(list.find((m) => m.matchId === 'alp-vs-bet')).toMatchObject({
      result: 'Beta won by 10 wickets',
      simulating: false,
      scores: [{ team: 'Alpha', runs: 12 }, { team: 'Beta', runs: 13 }],
    });
  });

  it('rejects impossible deliveries', async () => {
    await post('', newMatch({ oversPerInnings: 5 }));
    const codes = async (body) => (await ball(body)).body.error?.code;
    expect(await codes({ bowler: 'A 1' })).toBe('INVALID_BALL');
    expect(await codes({ type: 'bye', runs: 0 })).toBe('INVALID_BALL');
    expect(await codes({ type: 'noball', wicket: { kind: 'bowled' } })).toBe('INVALID_BALL');
    expect(await codes({ runs: 4, wicket: { kind: 'bowled' } })).toBe('INVALID_BALL');
    expect(await codes({ wicket: { kind: 'caught' } })).toBe('INVALID_BALL');
    expect(await codes({ runs: 9 })).toBe('VALIDATION_ERROR');

    // The bowler cannot change mid-over, nor bowl two overs in a row
    for (let i = 0; i < 6; i++) {
      if (i === 1) expect(await codes({ bowler: 'B 10' })).toBe('INVALID_BALL');
      expect((await ball({})).status).toBe(201);
    }
    expect(await codes({})).toBe('INVALID_BALL');
    expect((await ball({ bowler: 'B 10' })).status).toBe(201);
    expect(await Ball.countDocuments({ matchId: 'alp-vs-bet' })).toBe(7);
  });

  it('undoes the latest ball without reusing its number', async () => {
    await post('', newMatch());
    const undo = (seq, token = admin) =>
      request(app).delete(`/api/matches/alp-vs-bet/balls/${seq}`).set('Authorization', token);
    const snapshot = async () => (await request(app).get('/api/matches/alp-vs-bet')).body;

    await ball({ runs: 4 });
    const before = (await snapshot()).scorecard.innings[1];
    await ball({ wicket: { kind: 'caught', fielder: 'B 3' } });
    expect((await undo(2, fan)).status).toBe(403);
    expect((await undo(1)).body.error.code).toBe('NOT_LAST_BALL');
    expect((await undo(2)).body).toEqual({ removedSeq: 2 });
    expect((await undo(2)).body.error.code).toBe('NOT_LAST_BALL');
    expect((await snapshot()).scorecard.innings[1]).toEqual(before);
    expect((await ball({ runs: 1 })).body.ball.seq).toBe(3);

    // A ball that finished the match: undo reopens it. Then all the way back to the start.
    for (let i = 0; i < 4; i++) await ball({});
    expect((await ball({ bowler: 'A 11', runs: 6 })).body.completed).toBe(true);
    const finished = await snapshot();
    expect(finished.match.status).toBe('completed');
    await undo(finished.lastSeq);
    expect(await snapshot()).toMatchObject({
      match: { status: 'live' },
      lastSeq: finished.lastSeq,
      scorecard: { completed: false, result: null },
    });
    for (const b of (await snapshot()).balls.reverse()) expect((await undo(b.seq)).status).toBe(200);
    expect((await snapshot()).match.status).toBe('scheduled');
    expect((await undo(1)).status).toBe(409);
  });

  it('takes back prediction points when the ball that ended the over is undone', async () => {
    await post('', newMatch({ oversPerInnings: 5 }));
    await ball({ runs: 1 });
    const pick = await post('/alp-vs-bet/predictions', { innings: 1, over: 2, bucket: '0-5' }, fan);
    expect(pick.status).toBe(201);
    for (let i = 0; i < 5; i++) await ball({});
    let last;
    for (let i = 0; i < 6; i++) last = await ball({ bowler: 'B 10' });

    const points = async () =>
      (await request(app).get('/api/matches/alp-vs-bet/leaderboard')).body.leaderboard[0]?.points;
    await expect.poll(points).toBe(10);
    await request(app)
      .delete(`/api/matches/alp-vs-bet/balls/${last.body.ball.seq}`)
      .set('Authorization', admin);
    expect(await points()).toBeUndefined();
    await ball({ bowler: 'B 10', runs: 6 });
    await expect.poll(points).toBe(3);
  });

  it('refuses to undo while auto-play is on', async () => {
    await simulator.tickOnce('demo');
    await post('/demo/simulate', {});
    const res = await request(app).delete('/api/matches/demo/balls/1').set('Authorization', admin);
    expect(res.body.error.code).toBe('SIMULATOR_RUNNING');
  });

  it('keeps hand scoring and auto-play apart', async () => {
    await post('', newMatch());
    await post('/alp-vs-bet/simulate', {});
    expect((await ball({})).body.error.code).toBe('SIMULATOR_RUNNING');
    const stop = await request(app)
      .delete('/api/matches/alp-vs-bet/simulate')
      .set('Authorization', admin);
    expect(stop.body.running).toBe(false);

    // Simultaneous taps never store two balls with one seq
    const both = await Promise.all([ball({ runs: 1 }), ball({ runs: 1 })]);
    const saved = both.filter((r) => r.status === 201).length;
    expect(saved).toBeGreaterThanOrEqual(1);
    expect(await Ball.countDocuments({ matchId: 'alp-vs-bet' })).toBe(saved);
  });

  it('seeds a finished, a live and an upcoming sample match once', async () => {
    await seedSampleMatches();
    const count = await Ball.countDocuments();
    await seedSampleMatches();
    expect(await Ball.countDocuments()).toBe(count);

    const statuses = Object.fromEntries((await Match.find().lean()).map((m) => [m.matchId, m.status]));
    expect(statuses).toMatchObject({
      'sample-result': 'completed',
      'sample-live': 'live',
      'sample-upcoming': 'scheduled',
    });
    const done = (await request(app).get('/api/matches/sample-result')).body.scorecard;
    expect(done.completed).toBe(true);
    expect(done.result).toMatch(/won by|tied/);
    const live = (await request(app).get('/api/matches/sample-live')).body.scorecard;
    expect(live.currentInnings).toBe(2);
    expect(live.completed).toBe(false);
  });
});
