import { useState } from 'react';

function InningsTable({ innings }) {
  if (!innings) {
    return (
      <div className="kb-card rounded-none p-6 text-center text-sm text-slate-400">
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
      <div className="kb-card overflow-x-auto rounded-none">
        <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
          <h3 className="text-sm font-extrabold text-white">
            {innings.battingTeam?.name || `Innings ${innings.innings}`} Batting
          </h3>
          <span className="text-sm font-black tabular-nums text-emerald-400">
            {innings.runs}/{innings.wickets} ({innings.overs} ov)
          </span>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800/90 bg-[#081020]/60 text-slate-400">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Batter</th>
              <th className="px-2 py-2.5 text-right font-semibold">R</th>
              <th className="px-2 py-2.5 text-right font-semibold">B</th>
              <th className="px-2 py-2.5 text-right font-semibold">4s</th>
              <th className="px-2 py-2.5 text-right font-semibold">6s</th>
              <th className="px-4 py-2.5 text-right font-semibold">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {batterRows.map((b) => {
              const isStriker = !innings.completed && b.name === innings.striker;
              return (
                <tr key={b.name} className="text-slate-200 hover:bg-slate-800/20">
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-white">
                      {b.name}
                      {isStriker ? '*' : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">{b.dismissal}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-white">
                    {b.runs}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.balls}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.fours}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.sixes}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-sky-300">
                    {b.strikeRate}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="border-t border-slate-800/90 bg-[#081020]/50 px-4 py-2.5 text-xs text-slate-300">
          Extras: <strong className="text-white">{innings.extras?.total ?? 0}</strong> (Wd{' '}
          {innings.extras?.wide ?? 0}, Nb {innings.extras?.noball ?? 0}, B{' '}
          {innings.extras?.bye ?? 0}, Lb {innings.extras?.legbye ?? 0})
        </div>
      </div>

      <div className="kb-card overflow-x-auto rounded-none">
        <div className="border-b border-slate-800/90 px-4 py-3">
          <h3 className="text-sm font-extrabold text-white">
            {innings.bowlingTeam?.name || 'Bowling'}
          </h3>
        </div>
        {bowlerRows.length === 0 ? (
          <p className="p-4 text-xs text-slate-400">No overs bowled yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/90 bg-[#081020]/60 text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Bowler</th>
                <th className="px-2 py-2.5 text-right font-semibold">O</th>
                <th className="px-2 py-2.5 text-right font-semibold">M</th>
                <th className="px-2 py-2.5 text-right font-semibold">R</th>
                <th className="px-2 py-2.5 text-right font-semibold">W</th>
                <th className="px-4 py-2.5 text-right font-semibold">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {bowlerRows.map((bw) => (
                <tr key={bw.name} className="text-slate-200 hover:bg-slate-800/20">
                  <td className="px-4 py-2.5 font-bold text-white">{bw.name}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.overs}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.maidens}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{bw.runs}</td>
                  <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-emerald-400">
                    {bw.wickets}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-sky-300">
                    {bw.economy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(innings.fallOfWickets?.length ?? 0) > 0 && (
        <div className="kb-card rounded-none p-4">
          <h3 className="text-xs font-extrabold tracking-wider text-slate-400 uppercase">
            Fall of Wickets
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-slate-300">
            {innings.fallOfWickets.map((f) => (
              <span
                key={`${f.wicketNumber}-${f.playerOut}`}
                className="rounded-none border border-slate-700/80 bg-[#081020] px-2.5 py-1 tabular-nums"
              >
                <strong className="text-rose-300">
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
      <div className="kb-card rounded-none p-6 text-center text-sm text-slate-400">
        Loading scorecard...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="kb-card grid grid-cols-2 gap-1.5 rounded-none p-1.5">
        {[1, 2].map((num) => {
          const inn = scorecard.innings?.[num];
          const label = inn?.battingTeam?.shortName || `Innings ${num}`;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedInnings(num)}
              className={`rounded-none px-3 py-2 text-xs font-bold transition ${
                active === num
                  ? 'bg-gradient-to-r from-sky-500 to-emerald-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              Innings {num}: {label} {inn ? `(${inn.runs}/${inn.wickets})` : ''}
            </button>
          );
        })}
      </div>

      <InningsTable innings={scorecard.innings?.[active]} />
    </div>
  );
}
