import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createBus } from '../../src/realtime/bus.js';
import { createSimulatorRunner } from '../../src/simulator/runner.js';
import { seedDatabase } from '../../scripts/seed.js';
import { config } from '../../src/config.js';
import { Ball, ChatMessage, Match, Prediction } from '../../src/models/index.js';
import { resetChatRateLimits } from '../../src/services/chatService.js';
import { pruneOldCycles } from '../../src/services/matchService.js';
import { scoreOverPredictions } from '../../src/services/predictionService.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

describe('Full REST API contract: matches, balls, predictions, leaderboard, chat, ask, simulate', () => {
  let bus;
  let simulator;
  let app;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    resetChatRateLimits();
    bus = createBus();
    simulator = createSimulatorRunner({ bus, intervalMs: 2500, seed: 42 });
    app = createApp({ bus, simulator });
    await seedDatabase();
  });

  afterEach(async () => {
    simulator.stopAll();
    await bus.close();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function signupFan(email = 'fan1@example.com', name = 'Fan One') {
    const res = await request(app).post('/api/auth/signup').send({
      email,
      password: 'password123',
      name,
    });
    expect(res.status).toBe(201);
    return res.body;
  }

  async function loginAdmin() {
    const res = await request(app).post('/api/auth/login').send({
      email: config.adminEmail,
      password: config.adminPassword,
    });
    expect(res.status).toBe(200);
    return res.body;
  }

  it('serves matches list, match snapshot, 404 for unknown match, and /balls?since with oldestSeq', async () => {
    const listRes = await request(app).get('/api/matches');
    expect(listRes.status).toBe(200);
    expect(listRes.body.matches).toHaveLength(1);
    expect(listRes.body.matches[0].matchId).toBe('demo');

    const missingRes = await request(app).get('/api/matches/nonexistent');
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('MATCH_NOT_FOUND');

    // Generate 5 balls deterministically
    for (let i = 0; i < 5; i++) {
      await simulator.tickOnce('demo');
    }

    const snapRes = await request(app).get('/api/matches/demo');
    expect(snapRes.status).toBe(200);
    expect(snapRes.body.lastSeq).toBe(5);
    expect(snapRes.body.scorecard.innings[1]).toBeTruthy();

    const ballsRes = await request(app).get('/api/matches/demo/balls?since=2');
    expect(ballsRes.status).toBe(200);
    expect(ballsRes.body.oldestSeq).toBe(1);
    expect(ballsRes.body.balls.map((b) => b.seq)).toEqual([3, 4, 5]);

    const badSince = await request(app).get('/api/matches/demo/balls?since=-5');
    expect(badSince.status).toBe(400);
  });

  it('enforces prediction auth, concurrent duplicates (one 201 + one 409), locked over (409), and current-cycle leaderboard', async () => {
    const fan1 = await signupFan('p1@example.com', 'Priya');
    const fan2 = await signupFan('p2@example.com', 'Rohan');

    // Unauthenticated -> 401
    const unauth = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 2, bucket: '6-10' });
    expect(unauth.status).toBe(401);

    // Invalid bucket -> 400
    const badBucket = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1.token}`)
      .send({ innings: 1, over: 2, bucket: '99+' });
    expect(badBucket.status).toBe(400);

    // Tick ball 1 of innings 1 over 1 -> over 1 is locked, over 2 is open
    await simulator.tickOnce('demo');

    const lockedRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1.token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.error.code).toBe('OVER_LOCKED');

    // Concurrent duplicate predictions by fan1 for over 2 -> exactly one 201 and one 409
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fan1.token}`)
        .send({ innings: 1, over: 2, bucket: '6-10' }),
      request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fan1.token}`)
        .send({ innings: 1, over: 2, bucket: '6-10' }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Fan2 predicts 0-5 for over 2, and both can predict innings 2 over 1 during innings 1
    const f2Res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2.token}`)
      .send({ innings: 1, over: 2, bucket: '0-5' });
    expect(f2Res.status).toBe(201);

    const inn2Open = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1.token}`)
      .send({ innings: 2, over: 1, bucket: '11+' });
    expect(inn2Open.status).toBe(201);

    // Finish over 1 and over 2 so over 2 gets scored
    let safety = 0;
    while (safety < 30) {
      const b = await simulator.tickOnce('demo');
      safety += 1;
      if (b.innings === 1 && b.over === 3) break;
    }

    // Score over 2 explicitly (idempotent even if runner side-effect also ran)
    await scoreOverPredictions({ matchId: 'demo', cycle: 1, innings: 1, over: 2 });

    const lbRes = await request(app).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard.length).toBeGreaterThanOrEqual(1);
    // Verify descending order
    const pts = lbRes.body.leaderboard.map((e) => e.points);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));

    // Advance match cycle -> leaderboard resets for new cycle!
    await Match.updateOne({ matchId: 'demo' }, { $set: { cycle: 2 } });
    const nextCycleLb = await request(app).get('/api/matches/demo/leaderboard');
    expect(nextCycleLb.status).toBe(200);
    expect(nextCycleLb.body.leaderboard).toEqual([]);
    // Old cycle predictions still exist in DB
    expect(await Prediction.countDocuments({ matchId: 'demo', cycle: 1 })).toBe(3);
  });

  it('enforces chat validation, moderation (422, not saved), and sliding-window rate limit (5/10s, blocked counts)', async () => {
    const fan = await signupFan('chat@example.com', 'Chatter');

    // Unauthenticated -> 401
    const noAuth = await request(app).post('/api/matches/demo/chat').send({ text: 'Hello' });
    expect(noAuth.status).toBe(401);

    // 4 valid messages + 1 moderated (422) = 5 attempts in 10s
    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fan.token}`)
        .send({ text: `Cheer ${i}` });
      expect(res.status).toBe(201);
    }

    const moderated = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'you are a chutiya' });
    expect(moderated.status).toBe(422);
    expect(moderated.body.error.code).toBe('CHAT_MODERATED');

    // 6th message within 10s gets 429 (proving blocked message counted toward rate limit!)
    const rateLimited = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'Sixth message' });
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.error.code).toBe('CHAT_RATE_LIMITED');

    // Moderated message was NEVER saved
    const chatRes = await request(app).get('/api/matches/demo/chat');
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.messages).toHaveLength(4);
    expect(await ChatMessage.countDocuments({ matchId: 'demo' })).toBe(4);
  });

  it('serves Ask the match (401 without token, 200 grounded answer) and admin-only simulate (401/403/200 idempotent)', async () => {
    const fan = await signupFan('ask@example.com', 'Asker');
    const admin = await loginAdmin();

    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');

    const askNoAuth = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the score?' });
    expect(askNoAuth.status).toBe(401);

    const askOk = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ question: 'What is the current score?' });
    expect(askOk.status).toBe(200);
    expect(askOk.body.answer).toBeTypeOf('string');
    expect(askOk.body.answer.length).toBeGreaterThan(5);

    // Simulate auth & role enforcement
    const simNoAuth = await request(app).post('/api/matches/demo/simulate');
    expect(simNoAuth.status).toBe(401);

    const simFan = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fan.token}`);
    expect(simFan.status).toBe(403);

    // Admin with empty body starts simulator
    const simAdmin1 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(simAdmin1.status).toBe(200);
    expect(simAdmin1.body).toMatchObject({ matchId: 'demo', running: true, started: true });

    // Second call returns 200 without starting a duplicate simulator
    const simAdmin2 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(simAdmin2.status).toBe(200);
    expect(simAdmin2.body).toMatchObject({ matchId: 'demo', running: true, started: false });
  });

  it('prunes balls older than 10 completed cycles while preserving current cycle and updating oldestSeq', async () => {
    const docs = [];
    for (let cycle = 1; cycle <= 13; cycle++) {
      docs.push({
        matchId: 'demo',
        seq: cycle,
        cycle,
        innings: 1,
        over: 1,
        ballInOver: 1,
        legal: true,
        striker: 'R. Sharma',
        nonStriker: 'I. Kishan',
        bowler: 'B. Kumar',
        runsBat: 1,
        extras: { type: 'none', runs: 0 },
        wicket: null,
        score: { runs: 1, wickets: 0 },
      });
    }
    await Ball.insertMany(docs);

    const pruned = await pruneOldCycles('demo', 13);
    expect(pruned.deletedCount).toBe(2); // cycles 1 and 2 pruned; cycles 3..13 kept

    const res = await request(app).get('/api/matches/demo/balls?since=0');
    expect(res.status).toBe(200);
    expect(res.body.oldestSeq).toBe(3);
    expect(res.body.balls[0].seq).toBe(3);
  });
});
