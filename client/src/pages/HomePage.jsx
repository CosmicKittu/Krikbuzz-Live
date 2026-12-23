import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHealth } from '../lib/api.js';

export default function HomePage() {
  const [apiState, setApiState] = useState({ loading: true, ok: false, error: null });

  async function checkApi() {
    setApiState({ loading: true, ok: false, error: null });
    try {
      const data = await getHealth();
      setApiState({ loading: false, ok: data?.status === 'ok', error: null });
    } catch (err) {
      setApiState({ loading: false, ok: false, error: err.message });
    }
  }

  useEffect(() => {
    checkApi();
  }, []);

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h1 className="text-2xl font-bold text-white">Live Cricket Match Centre</h1>
        <p className="mt-2 text-sm text-slate-300">
          Real-time ball-by-ball scoreboard, over predictions, leaderboard, fan chat, and verified AI match Q&amp;A.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            to="/match/demo"
            className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Open Demo Match
          </Link>
          <span className="text-xs text-slate-400" role="status">
            {apiState.loading
              ? 'Checking API status...'
              : apiState.ok
                ? 'API status: Online'
                : `API offline: ${apiState.error}`}
          </span>
          {!apiState.loading && !apiState.ok && (
            <button
              type="button"
              onClick={checkApi}
              className="rounded border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
