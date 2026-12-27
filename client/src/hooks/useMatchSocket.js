import { useCallback, useEffect, useRef, useState } from 'react';
import { applyBall, getOpenPredictionWindows } from '@krikbuzz/shared/scoring.js';
import {
  getBallsSince,
  getChat,
  getLeaderboard,
  getMatchSnapshot,
} from '../lib/api.js';

const MAX_FEED_BALLS = 240;
const MAX_CHAT_MESSAGES = 100;

function getWsOrigin() {
  const apiBase = import.meta.env.VITE_API_BASE;
  if (apiBase && /^https?:\/\//.test(apiBase)) {
    return apiBase.replace(/^http/, 'ws').replace(/\/+$/, '');
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

/**
 * Owns live match state and WebSocket lifecycle:
 * 1. Loads match snapshot, leaderboard, and recent chat.
 * 2. Connects to `/ws?matchId=<id>&since=<lastSeq>`.
 * 3. Applies balls purely via `@krikbuzz/shared/scoring.js`, ignoring seen `seq`.
 * 4. On sequence gaps, fills via `/balls?since=` (or reloads snapshot if pruned).
 * 5. Reconnects with exponential backoff + jitter and exposes visible connection state.
 */
export function useMatchSocket(matchId) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [openWindows, setOpenWindows] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [viewers, setViewers] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [socketEpoch, setSocketEpoch] = useState(0);

  const lastSeqRef = useRef(0);
  const heldSeqsRef = useRef(new Set());
  const gapFillingRef = useRef(false);
  const attemptRef = useRef(0);

  /** `quiet` keeps the page on screen while the fresh copy loads. */
  const loadSnapshot = useCallback(async ({ quiet = false } = {}) => {
    if (!matchId) return;
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const [snap, lb, chat] = await Promise.all([
        getMatchSnapshot(matchId),
        getLeaderboard(matchId),
        getChat(matchId),
      ]);

      lastSeqRef.current = snap.lastSeq ?? 0;
      heldSeqsRef.current = new Set((snap.balls ?? []).map((b) => b.seq));
      setMatch(snap.match);
      setScorecard(snap.scorecard);
      setBalls((snap.balls ?? []).slice(-MAX_FEED_BALLS));
      setOpenWindows(snap.openWindows ?? getOpenPredictionWindows(snap.scorecard));
      setSummaries((prev) => prev.filter((s) => snap.scorecard.innings?.[s.innings]?.completed));
      setLeaderboard(lb.leaderboard ?? []);
      setChatMessages(chat.messages ?? []);
      setLoading(false);
      setSocketEpoch((n) => n + 1);
    } catch (err) {
      setError(err.message || 'Failed to load match data');
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const applyIncomingBall = useCallback((ball) => {
    if (typeof ball?.seq !== 'number') return;
    if (ball.seq <= lastSeqRef.current) return;

    lastSeqRef.current = ball.seq;
    heldSeqsRef.current.add(ball.seq);

    setScorecard((prev) => {
      if (!prev) return prev;
      const next = applyBall(prev, ball);
      setOpenWindows(getOpenPredictionWindows(next));

      // Announce wickets and over ends via aria-live="polite" (never every ball)
      const activeInn = next.innings?.[ball.innings];
      if (ball.wicket) {
        setAnnouncement(
          `Wicket! ${ball.wicket.playerOut} out (${ball.wicket.kind}). Score ${activeInn?.runs ?? ball.score?.runs}/${activeInn?.wickets ?? ball.score?.wickets}.`
        );
      } else if (ball.legal && activeInn && activeInn.legalBalls > 0 && activeInn.legalBalls % 6 === 0) {
        setAnnouncement(
          `End of over ${ball.over}. Score ${activeInn.runs}/${activeInn.wickets} in ${activeInn.overs} overs.`
        );
      }

      return next;
    });

    setMatch((prev) =>
      prev ? { ...prev, lastSeq: ball.seq, cycle: ball.cycle ?? prev.cycle } : prev
    );

    setBalls((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].cycle !== ball.cycle) {
        setSummaries([]);
        return [ball];
      }
      if (prev.some((b) => b.seq === ball.seq)) return prev;
      const next = [...prev, ball];
      return next.length > MAX_FEED_BALLS ? next.slice(-MAX_FEED_BALLS) : next;
    });
  }, []);

  const fillGap = useCallback(async () => {
    if (gapFillingRef.current || !matchId) return;
    gapFillingRef.current = true;
    try {
      const currentSince = lastSeqRef.current;
      const res = await getBallsSince(matchId, currentSince);
      if (res.oldestSeq !== null && currentSince < res.oldestSeq - 1) {
        // Older balls were pruned; reload full snapshot
        await loadSnapshot();
        return;
      }
      for (const b of res.balls ?? []) {
        applyIncomingBall(b);
      }
    } catch {
      // Next reconnect or gap check will retry
    } finally {
      gapFillingRef.current = false;
    }
  }, [matchId, applyIncomingBall, loadSnapshot]);

  useEffect(() => {
    if (!matchId || socketEpoch === 0) return undefined;

    let closedByCleanup = false;
    let socket = null;
    let reconnectTimer = null;

    function connect() {
      setConnectionStatus(attemptRef.current === 0 ? 'connecting' : 'reconnecting');
      const params = new URLSearchParams({
        matchId,
        since: String(lastSeqRef.current),
      });
      const wsUrl = `${getWsOrigin()}/ws?${params.toString()}`;

      socket = new WebSocket(wsUrl);

      socket.addEventListener('open', () => {
        attemptRef.current = 0;
        setConnectionStatus('connected');
      });

      socket.addEventListener('message', (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (msg.type) {
          case 'ball': {
            if (typeof msg.seq !== 'number') return;
            if (msg.seq <= lastSeqRef.current) return;
            if (lastSeqRef.current > 0 && msg.seq > lastSeqRef.current + 1) {
              fillGap();
              return;
            }
            applyIncomingBall(msg);
            break;
          }
          case 'ball_removed': {
            // A scorer undid this ball. Balls cannot be un-applied, so start from a fresh copy.
            if (heldSeqsRef.current.delete(msg.ballSeq)) {
              setAnnouncement('The last ball was removed by the scorer.');
              loadSnapshot({ quiet: true });
            }
            break;
          }
          case 'commentary': {
            setBalls((prev) =>
              prev.map((b) => (b.seq === msg.ballSeq ? { ...b, commentary: msg.text } : b))
            );
            break;
          }
          case 'chat': {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              const next = [...prev, { id: msg.id, name: msg.name, text: msg.text, createdAt: msg.createdAt }];
              return next.length > MAX_CHAT_MESSAGES ? next.slice(-MAX_CHAT_MESSAGES) : next;
            });
            break;
          }
          case 'viewers': {
            setViewers(msg.count);
            break;
          }
          case 'leaderboard': {
            setLeaderboard(msg.leaderboard ?? []);
            break;
          }
          case 'prediction_window': {
            if (msg.innings && msg.over) {
              setOpenWindows((prev) => {
                const exists = prev.some((w) => w.innings === msg.innings && w.over === msg.over);
                return exists ? prev : [{ innings: msg.innings, over: msg.over }, ...prev];
              });
            }
            break;
          }
          case 'innings_summary': {
            setSummaries((prev) => [
              ...prev.filter((s) => s.innings !== msg.innings),
              { innings: msg.innings, summary: msg.summary, highlights: msg.highlights ?? [] },
            ]);
            break;
          }
          default:
            break;
        }
      });

      socket.addEventListener('close', () => {
        if (closedByCleanup) return;
        attemptRef.current += 1;
        setViewers(null);
        const base = Math.min(1000 * 2 ** (attemptRef.current - 1), 15_000);
        const jitter = Math.floor(Math.random() * 500);
        setConnectionStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, base + jitter);
      });
    }

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [matchId, socketEpoch, applyIncomingBall, fillGap, loadSnapshot]);

  return {
    loading,
    error,
    reload: () => loadSnapshot(),
    connectionStatus,
    match,
    scorecard,
    balls,
    openWindows,
    leaderboard,
    chatMessages,
    summaries,
    viewers,
    announcement,
  };
}
