import { Fragment, useState } from 'react';
import { Doodle, DoodleNote } from './Doodles.jsx';

function getOutcomePill(ball) {
  if (ball.wicket) {
    return { label: 'WICKET', classes: 'bg-coral text-pen' };
  }
  if (ball.runsBat === 6) {
    return { label: '6 RUNS', classes: 'bg-leaf text-pen' };
  }
  if (ball.runsBat === 4) {
    return { label: '4 RUNS', classes: 'bg-sky text-pen' };
  }
  if (ball.extras?.type && ball.extras.type !== 'none') {
    return {
      label: `${ball.extras.type.toUpperCase()} +${ball.extras.runs}`,
      classes: 'bg-sun-soft text-sun-deep',
    };
  }
  const total = (ball.runsBat ?? 0) + (ball.extras?.runs ?? 0);
  if (total === 0) {
    return { label: 'DOT', classes: 'bg-paper text-ink-soft' };
  }
  return {
    label: `${total} RUN${total === 1 ? '' : 'S'}`,
    classes: 'bg-paper text-ink',
  };
}

/** Runs and wickets for an over, once its sixth legal ball is in. Null while it is being bowled. */
function getOverEnd(ball, scorecard) {
  if (!ball.legal || ball.ballInOver !== 6) return null;
  const over = scorecard?.innings?.[ball.innings]?.overHistory.find((o) => o.over === ball.over);
  return over?.completed ? over : null;
}

export default function BallFeed({ balls, summaries, scorecard }) {
  const [filter, setFilter] = useState('all');

  const ordered = [...balls].reverse().filter((b) => {
    if (filter === 'wickets') return Boolean(b.wicket);
    if (filter === 'boundaries') return b.runsBat === 4 || b.runsBat === 6;
    return true;
  });

  return (
    <section className="kb-card overflow-hidden">
      {/* Header matching "AI LIVE COMMENTARY" + ALL / WICKETS / BOUNDARIES pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <Doodle name="mic" />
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
              className={`border-b-4 px-2 py-1 text-xs font-bold tracking-wider transition ${
                filter === f.id
                  ? 'border-coral text-ink'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Innings summaries */}
      {summaries.length > 0 && (
        <div className="space-y-2 border-b-2 border-dashed border-line p-3.5">
          {summaries.map((s) => (
            <article
              key={s.innings}
              className="border-l-4 border-leaf pl-3"
            >
              <h3 className="text-xs font-extrabold tracking-wider text-leaf-deep uppercase">
                Innings {s.innings} Summary
              </h3>
              <p className="mt-1 text-sm text-ink">{s.summary}</p>
              {s.highlights?.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-soft">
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
        <div className="p-6 text-center text-xs text-ink-soft">
          <DoodleNote>
            {balls.length === 0
              ? 'No deliveries in this cycle yet. Live ball-by-ball updates stream here automatically.'
              : `No ${filter} recorded in this cycle yet.`}
          </DoodleNote>
        </div>
      ) : (
        <ol className="divide-y divide-line" aria-label="Ball by ball commentary feed">
          {ordered.map((ball) => {
            const pill = getOutcomePill(ball);
            const overLabel = `${Math.max(0, ball.over - 1)}.${ball.ballInOver}`;
            const overEnd = filter === 'all' ? getOverEnd(ball, scorecard) : null;
            return (
              <Fragment key={ball.seq}>
                {overEnd && (
                  <li className="flex flex-wrap justify-between gap-2 bg-paper px-4 py-2 text-xs font-extrabold tabular-nums">
                    <span>
                      End of over {overEnd.over}, innings {ball.innings}
                    </span>
                    <span>
                      {overEnd.runs} run{overEnd.runs === 1 ? '' : 's'}
                      {overEnd.wickets > 0 &&
                        `, ${overEnd.wickets} wicket${overEnd.wickets === 1 ? '' : 's'}`}
                      {ball.score && ` · ${ball.score.runs}/${ball.score.wickets}`}
                    </span>
                  </li>
                )}
                <li
                  className="feed-in flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-paper"
                >
                  <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
                    <span className="mr-2 font-extrabold tabular-nums text-ink">{overLabel}</span>
                    <span className="text-ink-soft">
                      {ball.bowler} to {ball.striker} ·{' '}
                    </span>
                    <span className="text-ink">
                      {ball.commentary ||
                        (ball.wicket
                          ? `OUT! ${ball.wicket.playerOut} (${ball.wicket.kind})`
                          : `${(ball.runsBat ?? 0) + (ball.extras?.runs ?? 0)} run(s)`)}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 px-2 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${pill.classes}`}
                  >
                    {pill.label}
                  </span>
                </li>
              </Fragment>
            );
          })}
        </ol>
      )}
    </section>
  );
}
