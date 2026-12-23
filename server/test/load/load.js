/**
 * WebSocket load test harness (50 clients against BASE_URL).
 * Full fan-out latency assertions are wired up in Step 3 alongside the live simulator.
 */
import WebSocket from 'ws';

const baseUrl = process.env.BASE_URL || 'http://localhost:4000';
const wsUrl = baseUrl.replace(/^http/, 'ws') + '/ws?matchId=demo';
const clientCount = Number(process.env.LOAD_CLIENTS || 50);

async function run() {
  console.log(`Connecting ${clientCount} WebSocket clients to ${wsUrl}...`);
  const sockets = [];

  await Promise.all(
    Array.from({ length: clientCount }, () =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        sockets.push(ws);
        ws.once('open', resolve);
        ws.once('error', reject);
      })
    )
  );

  console.log(`All ${sockets.length} clients connected successfully.`);
  for (const ws of sockets) {
    ws.close();
  }
}

run().catch((err) => {
  console.error('Load test failed:', err.message);
  process.exit(1);
});
