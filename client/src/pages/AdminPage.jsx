import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MatchScores, MatchStatus } from '../components/MatchBits.jsx';
import { DoodleNote } from '../components/Doodles.jsx';
import NewMatchForm from '../components/NewMatchForm.jsx';
import ScoringPad from '../components/ScoringPad.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { getMatches } from '../lib/api.js';

export default function AdminPage() {
  const { user, isAuthenticated, openAuthModal } = useAuth();

  if (user?.role !== 'admin') {
    return (
      <div className="kb-card mx-auto max-w-lg space-y-4 p-8 text-center">
        <DoodleNote name="lock">
          <h1 className="font-display text-3xl">Admins only</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {isAuthenticated
              ? 'This account is a fan account. Log out, then sign in with the admin account.'
              : 'Sign in with the admin account to add matches and score them.'}
          </p>
        </DoodleNote>
        {!isAuthenticated && (
          <button type="button" onClick={openAuthModal} className="kb-btn px-5 py-2 text-sm font-bold">
            Sign In
          </button>
        )}
      </div>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const [params, setParams] = useSearchParams();
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState(null);
  const selectedId = params.get('match');
  const creating = params.has('new');
  const selected = matches?.find((m) => m.matchId === selectedId);

  const load = useCallback(async () => {
    try {
      setMatches((await getMatches()).matches);
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load matches');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl">Match dashboard</h1>
        <button
          type="button"
          onClick={() => setParams({ new: '1' })}
          className="kb-btn px-4 py-2 text-sm font-extrabold"
        >
          + New match
        </button>
      </div>

      {error && (
        <p role="alert" className="border-l-4 border-coral pl-3 text-sm text-coral-deep">
          {error}{' '}
          <button type="button" onClick={load} className="font-bold underline">
            Retry
          </button>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="kb-card order-2 lg:order-1 lg:col-span-4">
          {matches === null ? (
            <p className="p-4 text-sm text-ink-soft">{error ? 'No matches loaded.' : 'Loading...'}</p>
          ) : (
            <ul className="divide-y divide-line">
              {matches.map((m) => (
                <li key={m.matchId}>
                  <button
                    type="button"
                    aria-pressed={m.matchId === selectedId}
                    onClick={() => setParams({ match: m.matchId })}
                    className="w-full p-4 text-left hover:bg-sky-soft aria-pressed:bg-sky-soft"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <MatchStatus status={m.status} />
                      {m.simulating && <span className="text-xs text-ink-soft">Auto-play on</span>}
                    </span>
                    <span className="mt-2 block font-bold">{m.title}</span>
                    <MatchScores match={m} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="order-1 lg:order-2 lg:col-span-8">
          {creating ? (
            <NewMatchForm
              onCreated={(match) => {
                load();
                setParams({ match: match.matchId });
              }}
            />
          ) : (
            <div className="kb-card p-5">
              {selected ? (
                <ScoringPad
                  key={selected.matchId}
                  matchId={selected.matchId}
                  simulating={selected.simulating}
                  onChanged={load}
                />
              ) : (
                <DoodleNote>
                  {selectedId && matches
                    ? 'That match was not found. Pick one from the list.'
                    : 'Pick a match to score it, or add a new one.'}
                </DoodleNote>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
