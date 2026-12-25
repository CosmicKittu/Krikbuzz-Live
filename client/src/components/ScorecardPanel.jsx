import { useState } from 'react';

function InningsTable({ innings }) {
  if (!innings) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-5 text-center text-sm text-slate-400">
        This innings has not started yet.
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
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0e1a30]">
        <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
          <h3 className="text-sm font-bold text-white">
            {innings.battingTeam?.name || `Innings ${innings.innings}`} Batting
          </h3>
          <span className="text-sm font-bold tabular-nums text-emerald-400">
            {innings.runs}/{innings.wickets} ({innings.overs} ov)
          </span>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="px-3 py-2 font-medium">Batter</th>
              <th className="px-2 py-2 text-right font-medium">R</th>
              <th className="px-2 py-2 text-right font-medium">B</th>
              <th className="px-2 py-2 text-right font-medium">4s</th>
              <th className="px-2 py-2 text-right font-medium">6s</th>
              <th className="px-3 py-2 text-right font-medium">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {batterRows.map((b) => {
              const isStriker = !innings.completed && b.name === innings.striker;
              return (
                <tr key={b.name} className="text-slate-200">
                  <td className="px-3 py-2">
                    <div className="font-semibold text-white">
                      {b.name}
                      {isStriker ? '*' : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">{b.dismissal}</div>
                  </td>
                  <td className="px-2 py-2 text-right font-bold tabular-nums text-white">{b.runs}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{b.balls}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{b.fours}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{b.sixes}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{b.strikeRate}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="border-t border-slate-800 px-3.5 py-2 text-xs text-slate-300">
          Extras: <strong className="text-white">{innings.extras?.total ?? 0}</strong> (Wd{' '}
          {innings.extras?.wide ?? 0}, Nb {innings.extras?.noball ?? 0}, B {innings.extras?.bye ?? 0},
          Lb {innings.extras?.legbye ?? 0})
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0e1a30]">
        <div className="border-b border-slate-800 px-3.5 py-2.5">
          <h3 className="text-sm font-bold text-white">
            {innings.bowlingTeam?.name || 'Bowling'}
          </h3>
        </div>
        {bowlerRows.length === 0 ? (
          <p className="p-4 text-xs text-slate-400">No overs bowled yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Bowler</th>
                <th className="px-2 py-2 text-right font-medium">O</th>
                <th className="px-2 py-2 text-right font-medium">M</th>
                <th className="px-2 py-2 text-right font-medium">R</th>
                <th className="px-2 py-2 text-right font-medium">W</th>
                <th className="px-3 py-2 text-right font-medium">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {bowlerRows.map((bw) => (
                <tr key={bw.name} className="text-slate-200">
                  <td className="px-3 py-2 font-semibold text-white">{bw.name}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{bw.overs}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{bw.maidens}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{bw.runs}</td>
                  <td className="px-2 py-2 text-right font-bold tabular-nums text-emerald-400">
                    {bw.wickets}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{bw.economy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(innings.fallOfWickets?.length ?? 0) > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-3.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Fall of Wickets
          </h3>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300">
            {innings.fallOfWickets.map((f) => (
              <span
                key={`${f.wicketNumber}-${f.playerOut}`}
                className="rounded-lg border border-slate-700/80 bg-[#071020] px-2 py-1 tabular-nums"
              >
                <strong className="text-white">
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
      <div className="rounded-xl border border-slate-800 bg-[#0e1a30] p-6 text-center text-sm text-slate-400">
        Loading scorecard...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-[#0e1a30] p-1">
        {[1, 2].map((num) => {
          const inn = scorecard.innings?.[num];
          const label = inn?.battingTeam?.shortName || `Innings ${num}`;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedInnings(num)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active === num
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Inn {num}: {label} {inn ? `(${inn.runs}/${inn.wickets})` : ''}
            </button>
          );
        })}
      </div>

      <InningsTable innings={scorecard.innings?.[active]} />
    </div>
  );
}
