import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHealth, getMatches } from '../lib/api.js';
import RealMatches from '../components/RealMatches.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { MatchScores, MatchStatus } from '../components/MatchBits.jsx';
import BatterDoodle from '../components/BatterDoodle.jsx';
import { Cloud, Doodle, DoodleNote } from '../components/Doodles.jsx';

export default function HomePage() {
  const { user } = useAuth();
  const [state, setState] = useState({
    loading: true,
    apiOk: false,
    matches: [],
    error: null,
  });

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

  return (
    <section className="space-y-6">
      <div className="kb-card relative grid items-center gap-2 overflow-hidden bg-sky-soft lg:grid-cols-2">
        <Cloud className="doodle-drift absolute top-6 left-[38%] hidden h-12 w-24 lg:block" />
        <div className="relative p-6 pb-0 sm:p-10 sm:pb-2 lg:pb-10 lg:pl-14">
          <span
            role="status"
            className={`inline-block px-3 py-1 text-xs font-bold ${
              state.loading ? 'bg-card' : state.apiOk ? 'bg-leaf text-pen' : 'bg-coral text-pen'
            }`}
          >
            {state.loading ? 'Checking API...' : state.apiOk ? '● API Online' : '● API Offline'}
          </span>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] font-black text-coral-deep sm:text-7xl">
            Every ball, drawn live.
          </h1>
          <p className="mt-4 max-w-md text-base font-medium">
            Follow the match ball by ball, call the runs in the next over, climb the leaderboard and
            chat with other fans.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/match/demo"
              className="kb-btn inline-flex items-center gap-2 px-5 py-2.5 text-base font-extrabold"
            >
              <Doodle name="bat" />
              Watch Live Demo Match
            </Link>
            <Link
              to="/match/demo?tab=predictions"
              className="kb-btn inline-flex items-center gap-2 bg-card text-ink px-4 py-2.5 text-base font-bold"
            >
              <Doodle name="trophy" />
              Predictions &amp; Leaderboard
            </Link>
          </div>
        </div>
        <BatterDoodle className="mx-auto h-auto w-full max-w-[560px] px-2 pt-6" />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-3xl">
            <Doodle name="stumps" className="h-8 w-8" />
            Matches
          </h2>
          {!state.loading && (
            <button
              type="button"
              onClick={load}
              className="text-sm font-bold text-sky-deep underline-offset-4 hover:underline"
            >
              Refresh
            </button>
          )}
        </div>

        {state.loading ? (
          <div className="kb-card p-6 text-center text-sm text-ink-soft">
            <DoodleNote loading>Loading live matches...</DoodleNote>
          </div>
        ) : state.error ? (
          <div
            role="alert"
            className="kb-card flex flex-wrap items-center justify-between gap-3 border-coral-deep p-4 text-sm text-coral-deep"
          >
            <span>Failed to load matches: {state.error}</span>
            <button
              type="button"
              onClick={load}
              className="border-2 border-coral-deep px-3 py-1.5 text-xs font-semibold text-ink hover:bg-coral-soft"
            >
              Retry
            </button>
          </div>
        ) : state.matches.length === 0 ? (
          <div className="kb-card p-6 text-center text-sm text-ink-soft">
            <DoodleNote>
              No matches found. Run <code className="text-leaf-deep">npm run seed</code> to create
              the demo match.
            </DoodleNote>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {state.matches.map((m) => (
              <article
                key={m.matchId}
                className="kb-card doodle-hover flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <MatchStatus status={m.status} />
                    <span className="text-xs tabular-nums text-ink-soft">
                      {m.oversPerInnings} overs a side
                    </span>
                  </div>
                  <h3 className="mt-3 flex items-center gap-2 font-display text-2xl">
                    <Doodle name="bat" className="h-8 w-8" />
                    {m.title}
                  </h3>
                  <MatchScores match={m} />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    to={`/match/${encodeURIComponent(m.matchId)}${m.status === 'completed' ? '?tab=scorecard' : ''}`}
                    className="kb-btn px-4 py-2 text-xs font-extrabold"
                  >
                    {{ live: 'Watch Live', completed: 'Full Scorecard' }[m.status] ?? 'Match Page'}
                  </Link>
                  {m.status !== 'completed' && (
                    <Link
                      to={`/match/${encodeURIComponent(m.matchId)}?tab=predictions`}
                      className="px-2 py-2 text-sm font-bold text-sky-deep underline-offset-4 hover:underline"
                    >
                      Predictions
                    </Link>
                  )}
                  {user?.role === 'admin' && (
                    <Link
                      to={`/admin?match=${encodeURIComponent(m.matchId)}`}
                      className="px-2 py-2 text-sm font-bold text-sun-deep underline-offset-4 hover:underline"
                    >
                      Manage
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <RealMatches />
    </section>
  );
}
