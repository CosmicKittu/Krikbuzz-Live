import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHealth, getMatches, startSimulation } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

export default function HomePage() {
  const { user, token } = useAuth();
  const [state, setState] = useState({
    loading: true,
    apiOk: false,
    matches: [],
    error: null,
  });
  const [simNotice, setSimNotice] = useState(null);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [health, matchesRes] = await Promise.all([getHealth(), getMatches()]);
      setState({
        loading: false,
        apiOk: health?.status === 'ok',
        matches: matchesRes?.matches ?? [],
        error: null,
      });
    } catch (err) {
      setState({
        loading: false,
        apiOk: false,
        matches: [],
        error: err.message || 'Could not reach API',
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleStartSim(matchId) {
    setSimNotice(null);
    try {
      const res = await startSimulation(matchId, token);
      setSimNotice(
        res.started
          ? `Simulator started for ${matchId}.`
          : `Simulator is already running for ${matchId}.`
      );
    } catch (err) {
      setSimNotice(err.message || 'Failed to start simulator');
    }
  }

  return (
    <section className="space-y-6">
      <div className="kb-card-glow rounded-none p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Live Cricket Broadcast Centre
          </h1>
          <span
            role="status"
            className={`rounded-none border px-3 py-1 text-xs font-bold ${
              state.loading
                ? 'border-slate-700 text-slate-300'
                : state.apiOk
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            {state.loading ? 'Checking API...' : state.apiOk ? '● API Online' : '● API Offline'}
          </span>
        </div>

        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Real-time ball-by-ball stadium broadcast, zero-drop WebSocket replay, over predictions,
          cycle leaderboards, AI-moderated fan chat, and verified Ask Krikbuzz AI telemetry.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link
            to="/match/demo"
            className="inline-flex items-center gap-2 rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 hover:brightness-110"
          >
            Watch Live Demo Match
          </Link>
          <Link
            to="/match/demo?tab=predictions"
            className="inline-flex items-center gap-2 rounded-none border border-sky-400/40 bg-sky-500/10 px-4 py-2.5 text-sm font-bold text-sky-200 hover:bg-sky-500/20"
          >
            Predictions &amp; Leaderboard
          </Link>
        </div>
      </div>

      {simNotice && (
        <p
          role="status"
          className="rounded-none border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200"
        >
          {simNotice}
        </p>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold tracking-wider text-slate-300 uppercase">
            Active Matches
          </h2>
          {!state.loading && (
            <button
              type="button"
              onClick={load}
              className="rounded-none border border-slate-700/80 bg-[#0e1a30] px-3 py-1 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Refresh
            </button>
          )}
        </div>

        {state.loading ? (
          <div className="kb-card rounded-none p-6 text-center text-sm text-slate-400">
            Loading live matches...
          </div>
        ) : state.error ? (
          <div
            role="alert"
            className="kb-card flex flex-wrap items-center justify-between gap-3 rounded-none border-rose-500/40 p-4 text-sm text-rose-200"
          >
            <span>Failed to load matches: {state.error}</span>
            <button
              type="button"
              onClick={load}
              className="rounded-none border border-rose-400/50 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-900/50"
            >
              Retry
            </button>
          </div>
        ) : state.matches.length === 0 ? (
          <div className="kb-card rounded-none p-6 text-center text-sm text-slate-400">
            No matches found. Run <code className="text-emerald-300">npm run seed</code> to create
            the demo match.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {state.matches.map((m) => (
              <article
                key={m.matchId}
                className="kb-card flex flex-col justify-between rounded-none p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-none bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                      <span aria-hidden="true">●</span> {m.status}
                    </span>
                    <span className="text-xs tabular-nums text-slate-400">
                      {m.oversPerInnings} ov · Cycle {m.cycle}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-white">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {m.teams?.map((t) => t.shortName).join(' vs ')} · Ball #{m.lastSeq}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    to={`/match/${encodeURIComponent(m.matchId)}`}
                    className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:brightness-110"
                  >
                    Open Broadcast
                  </Link>
                  <Link
                    to={`/match/${encodeURIComponent(m.matchId)}?tab=predictions`}
                    className="rounded-none border border-slate-700 bg-[#081020] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-sky-500/60"
                  >
                    Predictions
                  </Link>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleStartSim(m.matchId)}
                      className="rounded-none border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                    >
                      Start Simulator
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
