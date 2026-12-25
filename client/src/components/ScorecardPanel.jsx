import { useState } from 'react';
import OverChart from './OverChart.jsx';
import { Doodle, DoodleNote } from './Doodles.jsx';

function InningsTable({ innings }) {
  if (!innings) {
    return (
      <div className="kb-card p-6 text-center text-sm text-ink-soft">
        <DoodleNote>This innings has not started yet.</DoodleNote>
      </div>
    );
  }

  const batterRows = (innings.battingOrder ?? Object.keys(innings.batters ?? {}))
    .map((name) => innings.batters?.[name])
    .filter(Boolean);

  const bowlerRows = (innings.bowlingOrder ?? Object.keys(innings.bowlers ?? {}))
    .map((name) => innings.bowlers?.[name])
    .filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="kb-card overflow-x-auto">
        <div className="flex items-center justify-between border-b-2 border-dashed border-line px-4 py-3">
          <h3 className="flex items-center gap-2 font-display text-xl text-ink">
            <Doodle name="bat" />
            {innings.battingTeam?.name || `Innings ${innings.innings}`} Batting
          </h3>
          <span className="text-sm font-black tabular-nums text-leaf-deep">
            {innings.runs}/{innings.wickets} ({innings.overs} ov)
          </span>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="border-b-2 border-dashed border-line bg-paper text-ink-soft">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Batter</th>
              <th className="px-2 py-2.5 text-right font-semibold">R</th>
              <th className="px-2 py-2.5 text-right font-semibold">B</th>
              <th className="px-2 py-2.5 text-right font-semibold">4s</th>
              <th className="px-2 py-2.5 text-right font-semibold">6s</th>
              <th className="px-4 py-2.5 text-right font-semibold">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {batterRows.map((b) => {
              const isStriker = !innings.completed && b.name === innings.striker;
              return (
                <tr key={b.name} className="text-ink hover:bg-paper">
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-ink">
                      {b.name}
                      {isStriker ? '*' : ''}
                    </div>
                    <div className="text-xs text-ink-soft">{b.dismissal}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-ink">
                    {b.runs}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.balls}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.fours}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.sixes}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-sky-deep">
                    {b.strikeRate}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="border-t-2 border-dashed border-line bg-paper px-4 py-2.5 text-xs text-ink-soft">
          Extras: <strong className="text-ink">{innings.extras?.total ?? 0}</strong> (Wd{' '}
          {innings.extras?.wide ?? 0}, Nb {innings.extras?.noball ?? 0}, B{' '}
          {innings.extras?.bye ?? 0}, Lb {innings.extras?.legbye ?? 0})
        </div>
      </div>

      <div className="kb-card overflow-x-auto">
        <div className="border-b-2 border-dashed border-line px-4 py-3">
          <h3 className="flex items-center gap-2 font-display text-xl text-ink">
            <Doodle name="ball" />
            {innings.bowlingTeam?.name || 'Bowling'}
          </h3>
        </div>
        {bowlerRows.length === 0 ? (
          <p className="p-4 text-xs text-ink-soft">No overs bowled yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b-2 border-dashed border-line bg-paper text-ink-soft">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Bowler</th>
                <th className="px-2 py-2.5 text-right font-semibold">O</th>
                <th className="px-2 py-2.5 text-right font-semibold">M</th>
                <th className="px-2 py-2.5 text-right font-semibold">R</th>
                <th className="px-2 py-2.5 text-right font-semibold">W</th>
                <th className="px-4 py-2.5 text-right font-semibold">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bowlerRows.map((bw) => (
                <tr key={bw.name} className="text-ink hover:bg-paper">
                  <td className="px-4 py-2.5 font-bold text-ink">{bw.name}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.overs}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.maidens}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.runs}</td>
                  <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-leaf-deep">
                    {bw.wickets}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-sky-deep">
                    {bw.economy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(innings.fallOfWickets?.length ?? 0) > 0 && (
        <div className="kb-card p-4">
          <h3 className="text-xs font-extrabold tracking-wider text-ink-soft uppercase">
            Fall of Wickets
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-ink-soft">
            {innings.fallOfWickets.map((f) => (
              <span
                key={`${f.wicketNumber}-${f.playerOut}`}
                className="rounded-doodle border-2 border-ink bg-paper px-2.5 py-1 tabular-nums"
              >
                <strong className="text-coral-deep">
                  {f.runs}-{f.wicketNumber}
                </strong>{' '}
                ({f.playerOut}, {f.overs})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ScorecardPanel({ scorecard }) {
  const [selectedInnings, setSelectedInnings] = useState(null);
  const active = selectedInnings ?? scorecard?.currentInnings ?? 1;

  if (!scorecard) {
    return (
      <div className="kb-card p-6 text-center text-sm text-ink-soft">
        <DoodleNote loading>Loading scorecard...</DoodleNote>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="kb-card grid grid-cols-2 gap-1.5 p-1.5">
        {[1, 2].map((num) => {
          const inn = scorecard.innings?.[num];
          const label = inn?.battingTeam?.shortName || `Innings ${num}`;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedInnings(num)}
              className={`rounded-doodle px-3 py-2 text-xs font-bold transition ${
                active === num
                  ? 'bg-leaf text-pen'
                  : 'text-ink-soft hover:bg-paper hover:text-ink'
              }`}
            >
              Innings {num}: {label} {inn ? `(${inn.runs}/${inn.wickets})` : ''}
            </button>
          );
        })}
      </div>

      <OverChart key={active} innings={scorecard.innings?.[active]} />
      <InningsTable innings={scorecard.innings?.[active]} />
    </div>
  );
}
