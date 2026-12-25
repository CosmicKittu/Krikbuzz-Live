export default function ScoreHeader({ match, scorecard, connectionStatus }) {
  const activeInnNum = scorecard?.currentInnings ?? 1;
  const activeInn = scorecard?.innings?.[activeInnNum] ?? scorecard?.innings?.[1];
  const inn1 = scorecard?.innings?.[1];

  const statusMeta =
    connectionStatus === 'connected'
      ? { label: 'LIVE', classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' }
      : connectionStatus === 'reconnecting'
        ? { label: 'RECONNECTING...', classes: 'border-amber-500/40 bg-amber-500/15 text-amber-200' }
        : { label: 'CONNECTING...', classes: 'border-sky-500/40 bg-sky-500/15 text-sky-200' };

  const strikerStats = activeInn?.striker ? activeInn.batters?.[activeInn.striker] : null;
  const nonStrikerStats = activeInn?.nonStriker ? activeInn.batters?.[activeInn.nonStriker] : null;
  const bowlerStats = activeInn?.currentBowler ? activeInn.bowlers?.[activeInn.currentBowler] : null;

  return (
    <section
      aria-label="Live scoreboard"
      className="sticky top-[53px] z-20 rounded-2xl border border-slate-700/80 bg-[#0e1a30]/95 p-3.5 shadow-xl backdrop-blur sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-slate-400">
            {match?.title || `Match ${match?.matchId}`} · Cycle {match?.cycle ?? 1}
          </p>
        </div>
        <span
          role="status"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${statusMeta.classes}`}
        >
          <span aria-hidden="true">●</span>
          {statusMeta.label}
        </span>
      </div>

      {activeInn ? (
        <div className="mt-2.5 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm font-bold text-emerald-400">
                {activeInn.battingTeam?.shortName || `INN ${activeInnNum}`}
              </span>
              <span className="text-2xl font-black tabular-nums text-white sm:text-3xl">
                {activeInn.runs}/{activeInn.wickets}
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-300">
                ({activeInn.overs} ov)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-slate-300">
              <span>
                CRR <strong className="text-white">{activeInn.runRate}</strong>
              </span>
              {activeInn.target !== null && (
                <span>
                  Target <strong className="text-amber-300">{activeInn.target}</strong>
                  {' · '}RRR <strong className="text-white">{activeInn.requiredRunRate}</strong>
                </span>
              )}
            </div>
          </div>

          {activeInnNum === 2 && inn1 && (
            <p className="text-xs text-slate-300">
              {inn1.battingTeam?.shortName}: {inn1.runs}/{inn1.wickets} ({inn1.overs} ov)
              {activeInn.target !== null && !scorecard.completed && (
                <>
                  {' · '}
                  <span className="font-semibold text-amber-300">
                    Need {Math.max(0, activeInn.target - activeInn.runs)} runs from{' '}
                    {Math.max(0, activeInn.oversPerInnings * 6 - activeInn.legalBalls)} balls
                  </span>
                </>
              )}
              {scorecard.result && (
                <span className="ml-2 font-bold text-emerald-300">{scorecard.result}</span>
              )}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-2 text-xs sm:grid-cols-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
              {activeInn.striker && (
                <span>
                  <strong className="text-white">{activeInn.striker}*</strong>{' '}
                  <span className="tabular-nums">
                    {strikerStats?.runs ?? 0}({strikerStats?.balls ?? 0})
                  </span>
                </span>
              )}
              {activeInn.nonStriker && (
                <span>
                  {activeInn.nonStriker}{' '}
                  <span className="tabular-nums">
                    {nonStrikerStats?.runs ?? 0}({nonStrikerStats?.balls ?? 0})
                  </span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300 sm:justify-end">
              {activeInn.currentBowler && (
                <span>
                  Bowl: <strong className="text-white">{activeInn.currentBowler}</strong>{' '}
                  <span className="tabular-nums">
                    {bowlerStats?.wickets ?? 0}/{bowlerStats?.runs ?? 0} ({bowlerStats?.overs ?? '0.0'})
                  </span>
                </span>
              )}

              {(activeInn.currentOverBalls?.length ?? 0) > 0 && (
                <div className="flex items-center gap-1" aria-label="Current over deliveries">
                  {activeInn.currentOverBalls.map((badge, i) => (
                    <span
                      key={`${badge}-${i}`}
                      className={`inline-flex min-w-[24px] items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                        badge === 'W'
                          ? 'bg-rose-600 text-white'
                          : badge === '6'
                            ? 'bg-emerald-500 text-slate-950'
                            : badge === '4'
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">Waiting for first ball...</p>
      )}
    </section>
  );
}
