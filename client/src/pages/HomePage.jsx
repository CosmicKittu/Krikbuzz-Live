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
      <div className="rounded-2xl border border-slate-800 bg-[#0e1a30] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Live Cricket Match Centre
          </h1>
          <span
            role="status"
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              state.loading
                ? 'border-slate-700 text-slate-300'
                : state.apiOk
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            {state.loading ? 'Checking API...' : state.apiOk ? 'API Online' : 'API Offline'}
          </span>
        </div>

        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Ball-by-ball live scoreboard with zero-drop reconnect replay, over-by-over predictions,
          cycle leaderboards, moderated fan chat, and verified AI match Q&amp;A.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            to="/match/demo"
            className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Watch Live Demo Match
          </Link>
        </div>
      </div>

      {simNotice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200"
        >
          {simNotice}
        </p>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Matches</h2>
          {!state.loading && (
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-slate-700 bg-[#0e1a30] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Refresh
            </button>
          )}
        </div>

        {state.loading ? (
          <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-6 text-center text-sm text-slate-400">
            Loading live matches...
          </div>
        ) : state.error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200"
          >
            <span>Failed to load matches: {state.error}</span>
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-900/50"
            >
              Retry
            </button>
          </div>
        ) : state.matches.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-6 text-center text-sm text-slate-400">
            No matches found. Run <code className="text-emerald-300">npm run seed</code> to create
            the demo match.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {state.matches.map((m) => (
              <article
                key={m.matchId}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0e1a30] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
                      {m.status}
                    </span>
                    <span className="text-xs tabular-nums text-slate-400">
                      {m.oversPerInnings} ov · Cycle {m.cycle}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-white">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {m.teams?.map((t) => t.shortName).join(' vs ')} · Ball #{m.lastSeq}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    to={`/match/${encodeURIComponent(m.matchId)}`}
                    className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    Open Match Centre
                  </Link>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleStartSim(m.matchId)}
                      className="rounded-lg border border-slate-700 bg-[#071020] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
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
