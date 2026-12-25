import { useState } from 'react';

function getOutcomePill(ball) {
  if (ball.wicket) {
    return { label: 'WICKET', classes: 'bg-rose-500 text-white' };
  }
  if (ball.runsBat === 6) {
    return { label: '6 RUNS', classes: 'bg-emerald-500 text-slate-950' };
  }
  if (ball.runsBat === 4) {
    return { label: '4 RUNS', classes: 'bg-sky-500 text-white' };
  }
  if (ball.extras?.type && ball.extras.type !== 'none') {
    return {
      label: `${ball.extras.type.toUpperCase()} +${ball.extras.runs}`,
      classes: 'bg-amber-500/25 text-amber-200 border border-amber-400/40',
    };
  }
  const total = (ball.runsBat ?? 0) + (ball.extras?.runs ?? 0);
  if (total === 0) {
    return { label: 'DOT', classes: 'bg-slate-800 text-slate-300' };
  }
  return {
    label: `${total} RUN${total === 1 ? '' : 'S'}`,
    classes: 'bg-slate-800/90 text-slate-200',
  };
}

export default function BallFeed({ balls, summaries }) {
  const [filter, setFilter] = useState('all');

  const ordered = [...balls].reverse().filter((b) => {
    if (filter === 'wickets') return Boolean(b.wicket);
    if (filter === 'boundaries') return b.runsBat === 4 || b.runsBat === 6;
    return true;
  });

  return (
    <section className="kb-card overflow-hidden rounded-none">
      {/* Header matching "AI LIVE COMMENTARY" + ALL / WICKETS / BOUNDARIES pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-4 py-3">
        <h2 className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-slate-200 uppercase">
          <span aria-hidden="true" className="text-sky-400">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
              <path d="M10 2a3 3 0 0 0-3 3v5a3 3 0 1 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M5.5 9.5a.75.75 0 0 0-1.5 0 6 6 0 0 0 5.25 5.953V17.5H7.5a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5h-1.75v-2.047A6 6 0 0 0 16 9.5a.75.75 0 0 0-1.5 0 4.5 4.5 0 1 1-9 0Z" />
            </svg>
          </span>
          AI Live Commentary
        </h2>

        <div className="flex items-center gap-1" role="group" aria-label="Filter commentary">
          {[
            { id: 'all', label: 'ALL' },
            { id: 'wickets', label: 'WICKETS' },
            { id: 'boundaries', label: 'BOUNDARIES' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-none px-2.5 py-1 text-[10px] font-bold tracking-wider transition ${
                filter === f.id
                  ? 'border border-sky-400/60 bg-sky-500/20 text-sky-300'
                  : 'border border-transparent bg-slate-800/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Innings summaries */}
      {summaries.length > 0 && (
        <div className="space-y-2 border-b border-slate-800/80 p-3.5">
          {summaries.map((s) => (
            <article
              key={s.innings}
              className="rounded-none border border-emerald-500/35 bg-emerald-950/30 p-3.5"
            >
              <h3 className="text-[11px] font-extrabold tracking-wider text-emerald-300 uppercase">
                Innings {s.innings} Summary
              </h3>
              <p className="mt-1 text-sm text-white">{s.summary}</p>
              {s.highlights?.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">
                  {s.highlights.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Ball rows */}
      {ordered.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400">
          {balls.length === 0
            ? 'No deliveries in this cycle yet. Live ball-by-ball updates stream here automatically.'
            : `No ${filter} recorded in this cycle yet.`}
        </div>
      ) : (
        <ol className="divide-y divide-slate-800/80" aria-label="Ball by ball commentary feed">
          {ordered.map((ball) => {
            const pill = getOutcomePill(ball);
            const overLabel = `${Math.max(0, ball.over - 1)}.${ball.ballInOver}`;
            return (
              <li
                key={ball.seq}
                className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-800/25"
              >
                <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
                  <span className="mr-2 font-extrabold tabular-nums text-white">{overLabel}</span>
                  <span className="text-slate-400">
                    {ball.bowler} to {ball.striker} ·{' '}
                  </span>
                  <span className="text-slate-100">
                    {ball.commentary ||
                      (ball.wicket
                        ? `OUT! ${ball.wicket.playerOut} (${ball.wicket.kind})`
                        : `${(ball.runsBat ?? 0) + (ball.extras?.runs ?? 0)} run(s)`)}
                  </span>
                </div>

                <span
                  className={`shrink-0 rounded-none px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${pill.classes}`}
                >
                  {pill.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
