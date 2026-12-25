import { useCallback, useEffect, useState } from 'react';
import { getRealMatches } from '../lib/api.js';
import { Doodle, DoodleNote } from './Doodles.jsx';

const STATES = {
  finished: { label: 'Result', classes: 'bg-leaf' },
  started: { label: 'Started', classes: 'bg-coral' },
  upcoming: { label: 'Upcoming', classes: 'bg-sky' },
  postponed: { label: 'Postponed', classes: 'bg-sun' },
};

const startFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

function summaryFor(match) {
  if (match.result) return match.result;
  if (match.state === 'finished') return 'Finished';
  if (match.state === 'started') return 'No score available from the free feed yet';
  if (match.state === 'postponed') return 'New date to be confirmed';
  return `Starts ${startFormat.format(new Date(match.startsAt))}`;
}

function TeamLine({ team }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 truncate font-display text-xl">{team.name}</span>
      {team.runs !== null && (
        <span className="shrink-0 font-extrabold tabular-nums">
          {team.runs}
          {team.wickets !== null && team.wickets < 10 ? `/${team.wickets}` : ''}
        </span>
      )}
    </p>
  );
}

export default function RealMatches() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setData(null);
    setError(null);
    try {
      const res = await getRealMatches();
      if (res.available) setData(res);
      else setError('The fixtures service is not answering right now.');
    } catch (err) {
      setError(err.message || 'Could not load real matches');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-3">
      <h2 className="flex items-center gap-2 font-display text-3xl">
        <Doodle name="globe" className="h-8 w-8" />
        Real Matches This Week
      </h2>

      {error ? (
        <div
          role="alert"
          className="kb-card flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
        >
          <span>{error}</span>
          <button type="button" onClick={load} className="kb-btn px-3 py-1.5 text-xs font-bold">
            Retry
          </button>
        </div>
      ) : !data ? (
        <div className="kb-card p-6 text-sm text-ink-soft">
          <DoodleNote loading>Loading fixtures and results...</DoodleNote>
        </div>
      ) : data.matches.length === 0 ? (
        <div className="kb-card p-6 text-sm text-ink-soft">
          <DoodleNote>No real matches listed in the next couple of days.</DoodleNote>
        </div>
      ) : (
        <ul className="kb-card divide-y divide-line px-4 sm:px-5">
          {data.matches.map((m) => {
            const state = STATES[m.state];
            return (
              <li
                key={m.id}
                className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
              >
                <div className="flex items-center gap-2 text-xs text-ink-soft sm:col-span-2">
                  <span
                    className={`shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-pen ${state.classes}`}
                  >
                    {state.label}
                  </span>
                  <span className="font-bold">{m.league}</span>
                </div>
                <div>
                  <TeamLine team={m.home} />
                  <TeamLine team={m.away} />
                </div>
                <div>
                  <p className="text-sm font-semibold">{summaryFor(m)}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                  {m.state !== 'upcoming' && `${startFormat.format(new Date(m.startsAt))} · `}
                  {m.venue}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-ink-soft">
        Fixtures and results from{' '}
        <a
          href="https://www.thesportsdb.com/"
          target="_blank"
          rel="noreferrer"
          className="font-bold underline"
        >
          TheSportsDB
        </a>
        , shown in your local time.{data?.stale ? ' This list may be out of date.' : ''}
      </p>
    </div>
  );
}
