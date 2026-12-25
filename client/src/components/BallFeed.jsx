import { formatBallBadge } from '@krikbuzz/shared/scoring.js';

function getBadgeStyle(ball) {
  if (ball.wicket) return 'border-rose-500/60 bg-rose-600 text-white';
  if (ball.runsBat === 6) return 'border-emerald-400/60 bg-emerald-500 text-slate-950';
  if (ball.runsBat === 4) return 'border-sky-400/60 bg-sky-500 text-slate-950';
  if (ball.extras?.type && ball.extras.type !== 'none') {
    return 'border-amber-400/60 bg-amber-500/20 text-amber-200';
  }
  return 'border-slate-700 bg-slate-800 text-slate-200';
}

export default function BallFeed({ balls, summaries }) {
  const ordered = [...balls].reverse();

  return (
    <div className="space-y-3">
      {summaries.length > 0 && (
        <div className="space-y-2">
          {summaries.map((s) => (
            <article
              key={s.innings}
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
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

      {ordered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-6 text-center text-sm text-slate-400">
          No balls bowled in this cycle yet. Stay tuned—live deliveries appear here automatically.
        </div>
      ) : (
        <ol className="space-y-2" aria-label="Ball by ball commentary feed">
          {ordered.map((ball) => {
            const badge = formatBallBadge(ball);
            const overLabel = `${Math.max(0, ball.over - 1)}.${ball.ballInOver}`;
            return (
              <li
                key={ball.seq}
                className="flex items-start gap-3 rounded-xl border border-slate-800/90 bg-[#0e1a30] p-3"
              >
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[11px] font-semibold tabular-nums text-slate-400">
                    {overLabel}
                  </span>
                  <span
                    className={`inline-flex min-w-[34px] items-center justify-center rounded-lg border px-1.5 py-1 text-xs font-extrabold tabular-nums ${getBadgeStyle(ball)}`}
                  >
                    {badge}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-400">
                    <span>
                      <strong className="text-slate-200">{ball.bowler}</strong> to{' '}
                      <strong className="text-slate-200">{ball.striker}</strong>
                    </span>
                    <span className="tabular-nums">
                      Inn {ball.innings} · {ball.score?.runs ?? 0}/{ball.score?.wickets ?? 0}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-snug text-slate-100">
                    {ball.commentary ||
                      (ball.wicket
                        ? `Wicket! ${ball.wicket.playerOut} (${ball.wicket.kind})`
                        : `${(ball.runsBat ?? 0) + (ball.extras?.runs ?? 0)} runs`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
