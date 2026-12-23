import { useEffect, useRef, useState } from 'react';

/**
 * WebSocket hook for `/ws?matchId=<id>&since=<seq>` with reconnect backoff.
 * Full replay/gap-recovery integration is completed in Steps 3 and 5.
 */
export function useMatchSocket(matchId, { since = null, enabled = true, onMessage } = {}) {
  const [status, setStatus] = useState(enabled ? 'connecting' : 'idle');
  const attemptRef = useRef(0);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!enabled || !matchId) {
      setStatus('idle');
      return undefined;
    }

    let closedByCleanup = false;
    let socket = null;
    let reconnectTimer = null;

    function connect() {
      setStatus(attemptRef.current === 0 ? 'connecting' : 'reconnecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({ matchId });
      if (since !== null && since !== undefined) {
        params.set('since', String(since));
      }
      const wsUrl = `${protocol}//${window.location.host}/ws?${params.toString()}`;

      socket = new WebSocket(wsUrl);

      socket.addEventListener('open', () => {
        attemptRef.current = 0;
        setStatus('connected');
      });

      socket.addEventListener('message', (event) => {
        try {
          const parsed = JSON.parse(event.data);
          onMessageRef.current?.(parsed);
        } catch {
          // Ignore non-JSON frames
        }
      });

      socket.addEventListener('close', () => {
        if (closedByCleanup) return;
        attemptRef.current += 1;
        const base = Math.min(1000 * 2 ** (attemptRef.current - 1), 15_000);
        const jitter = Math.floor(Math.random() * 500);
        setStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, base + jitter);
      });
    }

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [matchId, since, enabled]);

  return { status };
}
