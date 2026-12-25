/**
 * WebSocket load test harness: connects 50 clients to BASE_URL, waits for live balls,
 * and asserts every client receives every ball in order within 1 second.
 */
import WebSocket from 'ws';

const baseUrl = (process.env.BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
const matchId = process.env.LOAD_MATCH_ID || 'demo';
const wsUrl = `${baseUrl.replace(/^http/, 'ws')}/ws?matchId=${encodeURIComponent(matchId)}`;
const clientCount = Number(process.env.LOAD_CLIENTS || 50);
const targetBalls = Number(process.env.LOAD_BALLS || 3);
const maxLatencyMs = Number(process.env.LOAD_MAX_LATENCY_MS || 1000);
const timeoutMs = Number(process.env.LOAD_TIMEOUT_MS || 20_000);

async function run() {
  console.log(
    `Connecting ${clientCount} WebSocket clients to ${wsUrl} (expecting ${targetBalls} balls, max spread ${maxLatencyMs} ms)...`
  );

  /** @type {Array<{ ws: WebSocket, seqs: number[], seenAt: Map<number, number> }>} */
  const clients = [];
  /** @type {Map<number, { firstAt: number, lastAt: number, count: number, ballTs: number }>} */
  const ballStats = new Map();

  let resolveDone;
  let rejectDone;
  const donePromise = new Promise((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  const timeout = setTimeout(() => {
    rejectDone(new Error(`Timed out after ${timeoutMs} ms waiting for ${targetBalls} balls across ${clientCount} clients`));
  }, timeoutMs);

  let completedSeqs = 0;

  await Promise.all(
    Array.from({ length: clientCount }, () =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        const client = { ws, seqs: [], seenAt: new Map() };
        clients.push(client);

        ws.on('message', (data) => {
          let msg;
          try {
            msg = JSON.parse(data.toString());
          } catch {
            return;
          }
          if (msg.type !== 'ball' || typeof msg.seq !== 'number') return;

          const now = Date.now();
          if (client.seenAt.has(msg.seq)) {
            rejectDone(new Error(`Duplicate ball seq ${msg.seq} received by a client`));
            return;
          }
          if (client.seqs.length > 0 && msg.seq <= client.seqs[client.seqs.length - 1]) {
            rejectDone(
              new Error(
                `Out-of-order ball seq ${msg.seq} after ${client.seqs[client.seqs.length - 1]}`
              )
            );
            return;
          }

          client.seqs.push(msg.seq);
          client.seenAt.set(msg.seq, now);

          let stat = ballStats.get(msg.seq);
          if (!stat) {
            stat = {
              firstAt: now,
              lastAt: now,
              count: 0,
              ballTs: msg.ts ? Date.parse(msg.ts) : now,
            };
            ballStats.set(msg.seq, stat);
          }
          stat.count += 1;
          stat.firstAt = Math.min(stat.firstAt, now);
          stat.lastAt = Math.max(stat.lastAt, now);

          if (stat.count === clientCount) {
            completedSeqs += 1;
            const spread = stat.lastAt - stat.firstAt;
            const e2e = stat.lastAt - stat.ballTs;
            console.log(
              `Ball seq=${msg.seq}: delivered to ${stat.count}/${clientCount} clients (fan-out spread=${spread}ms, e2e=${e2e}ms)`
            );
            if (spread > maxLatencyMs) {
              rejectDone(
                new Error(`Ball seq=${msg.seq} fan-out spread ${spread}ms exceeded ${maxLatencyMs}ms`)
              );
              return;
            }
            if (completedSeqs >= targetBalls) {
              resolveDone();
            }
          }
        });

        ws.once('open', resolve);
        ws.once('error', reject);
      })
    )
  );

  console.log(`All ${clients.length} clients connected. Waiting for ${targetBalls} live balls...`);

  try {
    await donePromise;
    console.log(
      `PASS: All ${clientCount} clients received ${completedSeqs} balls in order within ${maxLatencyMs}ms.`
    );
  } finally {
    clearTimeout(timeout);
    for (const c of clients) {
      c.ws.close();
    }
  }
}

run().catch((err) => {
  console.error('Load test failed:', err.message);
  process.exit(1);
});
