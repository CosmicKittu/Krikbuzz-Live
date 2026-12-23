import { WebSocketServer } from 'ws';

const HEARTBEAT_MS = 30_000;

/**
 * Attach plain WebSocket hub on `/ws`.
 * Full replay/buffering/broadcast flow is implemented in Step 3.
 */
export function attachHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const matchId = url.searchParams.get('matchId');
    const sinceParam = url.searchParams.get('since');

    if (!matchId) {
      ws.close(1008, 'matchId query parameter is required');
      return;
    }

    if (sinceParam !== null && (!/^\d+$/.test(sinceParam) || !Number.isSafeInteger(Number(sinceParam)))) {
      ws.close(1008, 'Invalid since parameter');
      return;
    }

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref?.();

  return {
    wss,
    close() {
      clearInterval(heartbeat);
      wss.close();
    },
  };
}
