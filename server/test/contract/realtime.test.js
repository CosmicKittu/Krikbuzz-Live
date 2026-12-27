import http from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createBus } from '../../src/realtime/bus.js';
import { attachHub } from '../../src/realtime/hub.js';
import { createSimulatorRunner } from '../../src/simulator/runner.js';
import { seedDatabase } from '../../scripts/seed.js';
import { resetChatRateLimits } from '../../src/services/chatService.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

function openSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function waitForClose(url) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() }));
  });
}

function waitForCount(arr, count, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (arr.length >= count) {
        clearInterval(timer);
        resolve();
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(timer);
        reject(new Error(`Timed out waiting for ${count} items (got ${arr.length})`));
      }
    }, 15);
  });
}

describe('Realtime WebSocket hub & reconnect replay', () => {
  let bus;
  let simulator;
  let app;
  let server;
  let hub;
  let port;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    resetChatRateLimits();
    await seedDatabase();

    bus = createBus();
    simulator = createSimulatorRunner({ bus, intervalMs: 2500, seed: 99 });
    app = createApp({ bus, simulator });
    server = http.createServer(app);
    hub = attachHub(server, { bus });

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        port = server.address().port;
        resolve();
      });
    });
  });

  afterEach(async () => {
    simulator.stopAll();
    hub.close();
    await bus.close();
    await new Promise((resolve) => server.close(resolve));
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('rejects missing matchId or invalid since with WebSocket close code 1008', async () => {
    const noMatch = await waitForClose(`ws://127.0.0.1:${port}/ws`);
    expect(noMatch.code).toBe(1008);

    const badSince = await waitForClose(`ws://127.0.0.1:${port}/ws?matchId=demo&since=abc`);
    expect(badSince.code).toBe(1008);

    const negSince = await waitForClose(`ws://127.0.0.1:${port}/ws?matchId=demo&since=-1`);
    expect(negSince.code).toBe(1008);
  });

  it('tells fans how many are watching when someone joins or leaves', async () => {
    const counts = [];
    const ws1 = await openSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    ws1.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'viewers') counts.push(msg.count);
    });
    const ws2 = await openSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    await waitForCount(counts, 1);
    expect(counts.at(-1)).toBe(2);

    ws2.close();
    await waitForCount(counts, 2);
    expect(counts.at(-1)).toBe(1);
    ws1.close();
  });

  it('replays missed balls on reconnect with zero gaps, duplicates, or reordering—even when live balls arrive mid-replay', async () => {
    // 1. Connect live and receive balls 1..3
    const ws1 = await openSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const liveBalls = [];
    const nonBallMessages = [];

    ws1.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'ball') liveBalls.push(msg);
      else nonBallMessages.push(msg);
    });

    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');
    await waitForCount(liveBalls, 3);
    expect(liveBalls.map((b) => b.seq)).toEqual([1, 2, 3]);

    // Only ball messages carry `seq`
    for (const msg of nonBallMessages) {
      expect(msg).not.toHaveProperty('seq');
    }

    // 2. Disconnect client
    ws1.close();

    // 3. Balls 4..7 happen while offline
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');

    // 4. Reconnect with since=3 AND concurrently tick balls 8, 9, 10 while replay is in-flight!
    const reconnectedBalls = [];
    const ws2 = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=3`);
    ws2.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'ball') reconnectedBalls.push(msg);
    });

    // Fire live ticks concurrently while replay query is running
    const tickLoop = (async () => {
      await simulator.tickOnce('demo');
      await simulator.tickOnce('demo');
      await simulator.tickOnce('demo');
    })();

    await new Promise((resolve) => ws2.once('open', resolve));
    await tickLoop;

    await waitForCount(reconnectedBalls, 7);

    // Wait briefly to make sure no late duplicate frames appear
    await new Promise((resolve) => setTimeout(resolve, 100));

    const seqs = reconnectedBalls.map((b) => b.seq);
    expect(seqs).toEqual([4, 5, 6, 7, 8, 9, 10]);

    ws2.close();
  });

  it('tells connected and returning fans when a ball was undone', async () => {
    for (let i = 0; i < 3; i++) await simulator.tickOnce('demo');
    const watch = async (since) => {
      const seen = [];
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=${since}`);
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'ball') seen.push(msg.seq);
        if (msg.type === 'ball_removed') seen.push(`-${msg.ballSeq}`);
      });
      await new Promise((resolve) => ws.once('open', resolve));
      return { seen, ws };
    };

    const online = await watch(3);
    await simulator.undoLastBall('demo', 3);
    await simulator.tickOnce('demo');
    await expect.poll(() => online.seen).toEqual(['-3', 4]);

    // Held ball 3 while offline / never saw it
    const heldIt = await watch(3);
    const missedIt = await watch(2);
    await expect.poll(() => heldIt.seen).toEqual(['-3', 4]);
    await expect.poll(() => missedIt.seen).toEqual([4]);
    for (const { ws } of [online, heldIt, missedIt]) ws.close();
  });

  it('broadcasts approved chat messages over WebSocket and never broadcasts moderated ones', async () => {
    const signup = await request(app).post('/api/auth/signup').send({
      email: 'wsfan@example.com',
      password: 'password123',
      name: 'WS Fan',
    });

    const ws = await openSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const chatEvents = [];
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'chat') chatEvents.push(msg);
    });

    // Blocked message -> 422, never broadcast
    const blocked = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${signup.body.token}`)
      .send({ text: 'total asshole' });
    expect(blocked.status).toBe(422);

    // Approved message -> 201, broadcast
    const ok = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${signup.body.token}`)
      .send({ text: 'Boom! What a yorker!' });
    expect(ok.status).toBe(201);

    await waitForCount(chatEvents, 1);
    expect(chatEvents).toHaveLength(1);
    expect(chatEvents[0]).toMatchObject({
      type: 'chat',
      name: 'WS Fan',
      text: 'Boom! What a yorker!',
    });
    expect(chatEvents[0]).not.toHaveProperty('seq');

    ws.close();
  });

  it('fans out every ball to 50 concurrent WebSocket clients in order within 1 second', async () => {
    const clientCount = 50;
    const sockets = await Promise.all(
      Array.from({ length: clientCount }, () =>
        openSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`)
      )
    );

    const receivedByClient = sockets.map(() => []);
    const timestampsBySeq = new Map();

    sockets.forEach((ws, idx) => {
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type !== 'ball') return;
        receivedByClient[idx].push(msg.seq);
        const arr = timestampsBySeq.get(msg.seq) ?? [];
        arr.push(Date.now());
        timestampsBySeq.set(msg.seq, arr);
      });
    });

    const t0 = Date.now();
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');
    await simulator.tickOnce('demo');

    await Promise.all(receivedByClient.map((arr) => waitForCount(arr, 3, 2000)));
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(1000);
    for (const seqs of receivedByClient) {
      expect(seqs).toEqual([1, 2, 3]);
    }
    for (const seq of [1, 2, 3]) {
      const times = timestampsBySeq.get(seq);
      expect(times).toHaveLength(clientCount);
      expect(Math.max(...times) - Math.min(...times)).toBeLessThan(1000);
    }

    for (const ws of sockets) {
      ws.close();
    }
  });
});
