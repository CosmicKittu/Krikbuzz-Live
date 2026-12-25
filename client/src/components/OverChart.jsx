import { useState } from 'react';
import { Doodle } from './Doodles.jsx';

const PLOT_HEIGHT = 140;

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Runs per over for one innings. Tap, hover or focus a column to read that over. */
export default function OverChart({ innings }) {
  const [selectedOver, setSelectedOver] = useState(null);
  if (!innings) return null;

  const overs = innings.overHistory.map((o) => ({ ...o, live: false }));
  if (!innings.completed && innings.currentOverBalls.length > 0) {
    const live = {
      over: innings.currentOver,
      runs: innings.currentOverRuns,
      wickets: innings.currentOverWickets,
      bowler: innings.currentBowler,
      live: true,
    };
    if (!overs.some((o) => o.over === live.over)) overs.push(live);
  }
  if (overs.length === 0) return null;

  const step = Math.max(...overs.map((o) => o.runs)) > 20 ? 10 : 5;
  const top = Math.max(10, Math.ceil(Math.max(...overs.map((o) => o.runs)) / step) * step);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const shown = overs.find((o) => o.over === selectedOver) ?? overs[overs.length - 1];

  return (
    <section className="kb-card p-4">
      <h3 className="flex items-center gap-2 font-display text-xl">
        <Doodle name="chart" />
        Runs per over
      </h3>
      <p className="mt-1 text-sm">
        <strong className="tabular-nums">{plural(shown.runs, 'run')}</strong>
        {shown.wickets > 0 && (
          <strong className="tabular-nums">, {plural(shown.wickets, 'wicket')}</strong>
        )}{' '}
        <span className="text-ink-soft">
          · Over {shown.over}
          {shown.live ? ' (in progress)' : ''} · {shown.bowler}
        </span>
      </p>

      <div className="mt-6 flex gap-2">
        <div className="relative w-5 text-xs text-ink-soft" style={{ height: PLOT_HEIGHT }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 leading-none tabular-nums"
              style={{ bottom: `${(t / top) * 100}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height: PLOT_HEIGHT }}>
            {ticks.map((t) => (
              <div
                key={t}
                className="absolute right-0 left-0 border-t border-line"
                style={{ bottom: `${(t / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex">
              {Array.from({ length: innings.oversPerInnings }, (_, i) => {
                const o = overs.find((x) => x.over === i + 1);
                if (!o) return <span key={i} className="flex-1" />;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedOver(o.over)}
                    onPointerEnter={() => setSelectedOver(o.over)}
                    onFocus={() => setSelectedOver(o.over)}
                    aria-label={`Over ${o.over}: ${plural(o.runs, 'run')}, ${plural(o.wickets, 'wicket')}`}
                    className="relative h-full min-w-0 flex-1 px-px"
                  >
                    <span
                      className={`absolute inset-x-px bottom-0 mx-auto max-w-6 rounded-t-[4px] bg-[#1f7fd1] transition-[height] duration-300 ${
                        o.live ? 'opacity-55' : ''
                      } ${o === shown ? 'outline-2 outline-ink' : ''}`}
                      style={{ height: `${(o.runs / top) * 100}%` }}
                    />
                    {o.wickets > 0 && (
                      <span
                        className="absolute inset-x-0 text-center text-[11px] leading-none font-black text-coral-deep"
                        style={{ bottom: `calc(${(o.runs / top) * 100}% + 5px)` }}
                      >
                        {o.wickets > 1 ? o.wickets : ''}W
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-1.5 flex text-xs text-ink-soft" aria-hidden="true">
            {Array.from({ length: innings.oversPerInnings }, (_, i) => (
              <span key={i} className="flex min-w-0 flex-1 justify-center tabular-nums">
                {i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-1 text-center text-xs text-ink-soft">
        Over · W marks a wicket, a faded column is still being bowled
      </p>

      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-bold">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-ink-soft">
            <tr>
              <th className="py-1">Over</th>
              <th className="py-1">Bowler</th>
              <th className="py-1 text-right">Runs</th>
              <th className="py-1 text-right">Wickets</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {overs.map((o) => (
              <tr key={o.over}>
                <td className="py-1">{o.over}</td>
                <td className="py-1">{o.bowler}</td>
                <td className="py-1 text-right">{o.runs}</td>
                <td className="py-1 text-right">{o.wickets}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
