import { WebSocket, WebSocketServer } from 'ws';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { serializeBall } from '../services/matchService.js';

const HEARTBEAT_MS = 30_000;
const VIEWERS_DEBOUNCE_MS = 400;
const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MiB slow-client cutoff

function sendSafe(ws, raw) {
  if (ws.readyState !== WebSocket.OPEN) return false;
  if (ws.bufferedAmount > MAX_BUFFERED_BYTES) {
    ws.close(1013, 'Slow consumer, reconnect with since');
    return false;
  }
  ws.send(raw);
  return true;
}

/**
 * Attach plain WebSocket hub on `/ws?matchId=<id>&since=<seq>`.
 * Implements buffering-first replay so live balls arriving during replay are never lost or duplicated.
 */
export function attachHub(server, { bus } = {}) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  /** @type {Map<string, Set<{ ws: WebSocket, mode: 'buffering'|'live', queue: Array<{ raw: string, type: string, seq?: number }> }>>} */
  const rooms = new Map();
  const viewerTimers = new Map();

  /** Tell a room how many are connected. Debounced, so a burst of joins sends one message. */
  function announceViewers(matchId) {
    if (viewerTimers.has(matchId)) return;
    const timer = setTimeout(() => {
      viewerTimers.delete(matchId);
      broadcast(matchId, { type: 'viewers', count: rooms.get(matchId)?.size ?? 0 });
    }, VIEWERS_DEBOUNCE_MS);
    timer.unref?.();
    viewerTimers.set(matchId, timer);
  }

  function addClient(matchId, client) {
    let room = rooms.get(matchId);
    if (!room) {
      room = new Set();
      rooms.set(matchId, room);
    }
    room.add(client);
    announceViewers(matchId);
  }

  function removeClient(matchId, client) {
    const room = rooms.get(matchId);
    if (!room) return;
    if (!room.delete(client)) return;
    if (room.size === 0) {
      rooms.delete(matchId);
    } else {
      announceViewers(matchId);
    }
  }

  function broadcast(matchId, message) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    // Serialise once per broadcast, not once per client
    const raw = JSON.stringify(message);
    const msgType = message.type;
    const msgSeq = msgType === 'ball' ? message.seq : undefined;

    for (const client of room) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (client.mode === 'buffering') {
        client.queue.push({ raw, type: msgType, seq: msgSeq });
      } else {
        sendSafe(client.ws, raw);
      }
    }
  }

  const unsubscribeBus = bus
    ? bus.subscribeAll(({ matchId, message }) => broadcast(matchId, message))
    : null;

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const matchId = url.searchParams.get('matchId');
    const sinceParam = url.searchParams.get('since');

    if (!matchId || matchId.trim().length === 0) {
      ws.close(1008, 'matchId query parameter is required');
      return;
    }

    let since = null;
    if (sinceParam !== null) {
      if (!/^\d+$/.test(sinceParam)) {
        ws.close(1008, 'Invalid since parameter');
        return;
      }
      const parsed = Number(sinceParam);
      if (!Number.isSafeInteger(parsed) || parsed < 0) {
        ws.close(1008, 'Invalid since parameter');
        return;
      }
      since = parsed;
    }

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const client = {
      ws,
      mode: since !== null ? 'buffering' : 'live',
      queue: [],
    };
    addClient(matchId, client);

    ws.on('close', () => {
      removeClient(matchId, client);
    });
    ws.on('error', () => {
      removeClient(matchId, client);
    });

    if (since === null) {
      return;
    }

    // Reconnect replay protocol:
    // 1. Client is already registered in buffering mode above.
    // 2. Read balls with seq > since from MongoDB ascending and send them.
    // 3. Flush private queue, skipping any ball seq already sent.
    // 4. Switch client to live mode.
    try {
      const [missedBalls, match] = await Promise.all([
        Ball.find({ matchId, seq: { $gt: since } })
          .sort({ seq: 1 })
          .lean(),
        Match.findOne({ matchId }).select({ removedSeqs: 1 }).lean(),
      ]);

      // Balls the client may still hold that a scorer has undone since.
      for (const ballSeq of match?.removedSeqs ?? []) {
        if (ballSeq > since) continue;
        if (!sendSafe(ws, JSON.stringify({ type: 'ball_removed', ballSeq }))) return;
      }

      let highestSentSeq = since;
      for (const doc of missedBalls) {
        if (ws.readyState !== WebSocket.OPEN) return;
        const payload = { type: 'ball', ...serializeBall(doc) };
        if (!sendSafe(ws, JSON.stringify(payload))) return;
        highestSentSeq = doc.seq;
      }

      // Drain queued messages that arrived while MongoDB query ran
      while (client.queue.length > 0) {
        if (ws.readyState !== WebSocket.OPEN) return;
        const item = client.queue.shift();
        if (item.type === 'ball' && typeof item.seq === 'number') {
          if (item.seq <= highestSentSeq) {
            continue;
          }
          highestSentSeq = item.seq;
        }
        if (!sendSafe(ws, item.raw)) return;
      }

      client.mode = 'live';
    } catch (err) {
      console.error('[hub] replay failed:', err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, 'Replay failed');
      }
    }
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
    broadcast,
    getClientCount(matchId) {
      return rooms.get(matchId)?.size ?? 0;
    },
    close() {
      unsubscribeBus?.();
      clearInterval(heartbeat);
      for (const timer of viewerTimers.values()) clearTimeout(timer);
      viewerTimers.clear();
      for (const ws of wss.clients) {
        ws.terminate();
      }
      rooms.clear();
      wss.close();
    },
  };
}
