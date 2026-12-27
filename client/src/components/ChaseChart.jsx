import { useState } from 'react';
import { compareChase, getRunProgress } from '@krikbuzz/shared/insights.js';
import { Doodle } from './Doodles.jsx';

const HEIGHT = 180;
const FIRST = { stroke: '#c25a00', swatch: 'bg-[#c25a00]' };
const SECOND = { stroke: '#1f7fd1', swatch: 'bg-[#1f7fd1]' };

function verdict(chase, first, second) {
  const margin = Math.abs(chase.lead);
  const stage = `after ${chase.overs} over${chase.overs === 1 ? '' : 's'}`;
  if (margin === 0) return `${second} level with ${first} ${stage}`;
  return `${second} ${margin} run${margin === 1 ? '' : 's'} ${chase.lead > 0 ? 'ahead of' : 'behind'} ${first} ${stage}`;
}

/** Both innings' running totals on one scale. Shown once the chase has started. */
export default function ChaseChart({ scorecard }) {
  const [picked, setPicked] = useState(null);
  const first = scorecard?.innings?.[1];
  const second = scorecard?.innings?.[2];
  if (!first?.completed || !second) return null;

  const lines = [
    { ...FIRST, name: first.battingTeam?.shortName, points: getRunProgress(first) },
    { ...SECOND, name: second.battingTeam?.shortName, points: getRunProgress(second) },
  ];
  const overs = first.oversPerInnings;
  const highest = Math.max(first.runs, second.runs, 10);
  const step = [5, 10, 20, 50, 100].find((s) => highest / s <= 5) ?? 200;
  const top = Math.ceil(highest / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const x = (over) => (over / overs) * 100;
  const y = (runs) => 100 - (runs / top) * 100;

  const chase = compareChase(scorecard);
  const at = (line, over) => line.points.find((p) => p.over === over);
  const describe = (line, over) => {
    const p = at(line, over);
    return `${line.name} ${p ? `${p.runs}/${p.wickets}` : '–'}`;
  };

  return (
    <section className="kb-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl">
          <Doodle name="chart" />
          The chase
        </h2>
        <ul className="flex flex-wrap gap-4 text-xs font-bold">
          {lines.map((line) => (
            <li key={line.stroke} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-1 w-4 ${line.swatch}`} />
              {line.name}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2 w-2 rotate-45 bg-coral-deep" />
            Wicket in over
          </li>
        </ul>
      </div>
      <p className="mt-1 text-sm font-bold tabular-nums">
        {picked !== null
          ? `After over ${picked}: ${describe(lines[0], picked)}, ${describe(lines[1], picked)}`
          : chase
            ? verdict(chase, lines[0].name, lines[1].name)
            : `${lines[1].name} need ${second.target} to win`}
      </p>

      <div className="mt-5 flex gap-2">
        <div className="relative w-7 text-xs text-ink-soft" style={{ height: HEIGHT }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 leading-none tabular-nums"
              style={{ top: `${y(t)}%` }}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 pr-2">
          <div
            className="relative"
            style={{ height: HEIGHT }}
            onPointerLeave={() => setPicked(null)}
          >
            {ticks.map((t) => (
              <div
                key={t}
                className="absolute right-0 left-0 border-t border-line"
                style={{ top: `${y(t)}%` }}
              />
            ))}
            {picked !== null && (
              <div
                className="absolute top-0 bottom-0 border-l-2 border-ink-soft"
                style={{ left: `${x(picked)}%` }}
              />
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
            >
              {lines.map((line) => (
                <polyline
                  key={line.stroke}
                  points={line.points.map((p) => `${x(p.over)},${y(p.runs)}`).join(' ')}
                  fill="none"
                  stroke={line.stroke}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {lines.flatMap((line) =>
              line.points
                .filter((p) => p.wicketsInOver > 0)
                .map((p) => (
                  <span
                    key={`${line.stroke}-${p.over}`}
                    aria-hidden="true"
                    className="absolute h-2.5 w-2.5 -translate-1/2 rotate-45 border-2 border-card bg-coral-deep"
                    style={{ left: `${x(p.over)}%`, top: `${y(p.runs)}%` }}
                  />
                ))
            )}
            {Array.from({ length: overs }, (_, i) => i + 1).map((over) => (
              <button
                key={over}
                type="button"
                aria-label={`After over ${over}: ${describe(lines[0], over)}, ${describe(lines[1], over)}`}
                onClick={() => setPicked(over)}
                onPointerEnter={() => setPicked(over)}
                onFocus={() => setPicked(over)}
                onBlur={() => setPicked(null)}
                className="absolute top-0 h-full -translate-x-1/2"
                style={{ left: `${x(over)}%`, width: `${100 / overs}%` }}
              />
            ))}
          </div>
          <div className="relative mt-1.5 h-4 text-xs text-ink-soft" aria-hidden="true">
            {Array.from({ length: overs }, (_, i) => i + 1)
              .filter((over) => over === 1 || over % 5 === 0 || over === overs)
              .map((over) => (
                <span
                  key={over}
                  className="absolute -translate-x-1/2 tabular-nums"
                  style={{ left: `${x(over)}%` }}
                >
                  {over}
                </span>
              ))}
          </div>
          <p className="text-center text-xs text-ink-soft">Overs</p>
        </div>
      </div>

      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-bold">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-ink-soft">
            <tr>
              <th className="py-1">After over</th>
              {lines.map((line) => (
                <th key={line.stroke} className="py-1 text-right">
                  {line.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {Array.from({ length: overs }, (_, i) => i + 1)
              .filter((over) => lines.some((line) => at(line, over)))
              .map((over) => (
                <tr key={over}>
                  <td className="py-1">{over}</td>
                  {lines.map((line) => {
                    const p = at(line, over);
                    return (
                      <td key={line.stroke} className="py-1 text-right">
                        {p ? `${p.runs}/${p.wickets}` : '–'}
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
