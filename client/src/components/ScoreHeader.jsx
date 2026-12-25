import { formatBallBadge } from '@krikbuzz/shared/scoring.js';
import StadiumVisualizer from './StadiumVisualizer.jsx';

function TeamCrest({ shortName, variant = 'primary' }) {
  const styles =
    variant === 'primary'
      ? 'from-sky-500 to-blue-700 border-sky-300/60 text-white'
      : 'from-amber-400 to-orange-600 border-amber-200/60 text-slate-950';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border-2 bg-gradient-to-br text-xs font-black tracking-tight shadow-md sm:h-11 sm:w-11 sm:text-sm ${styles}`}
    >
      {(shortName || 'TM').slice(0, 3)}
    </span>
  );
}

function getRecentBallClass(badge) {
  if (badge === 'W') return 'bg-rose-500 text-white ring-1 ring-rose-300/60';
  if (badge === '6') return 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-300/70';
  if (badge === '4') return 'bg-sky-500 text-white ring-1 ring-sky-300/70';
  if (badge.includes('Wd') || badge.includes('Nb') || badge.includes('B') || badge.includes('Lb')) {
    return 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50';
  }
  return 'bg-slate-800/90 text-slate-200 ring-1 ring-slate-700';
}

export function LiveScoreTicker({ match, scorecard, connectionStatus }) {
  const activeInnNum = scorecard?.currentInnings ?? 1;
  const activeInn = scorecard?.innings?.[activeInnNum] ?? scorecard?.innings?.[1];
  const inn1 = scorecard?.innings?.[1];

  if (!activeInn) return null;

  const isConnected = connectionStatus === 'connected';
  const opponent = activeInn.bowlingTeam?.shortName || (activeInnNum === 1 ? 'INN2' : 'INN1');

  return (
    <div className="sticky top-[53px] z-20 -mx-3 mb-4 border-y border-slate-800/90 bg-[#0b1528]/95 px-3 py-2 backdrop-blur-md sm:-mx-5 sm:px-5">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs tabular-nums">
        <span className="font-extrabold text-white">
          {activeInn.battingTeam?.shortName} {activeInn.runs}/{activeInn.wickets}
        </span>
        <span className="text-slate-400">{activeInn.overs} OV</span>
        <span
          role="status"
          className={`inline-flex items-center gap-1 font-bold ${
            isConnected ? 'text-rose-400' : 'text-amber-300'
          }`}
        >
          <span aria-hidden="true">●</span>
          {isConnected ? 'LIVE' : 'RECONNECTING...'}
        </span>
        <span className="text-slate-500">vs</span>
        <span className="font-bold text-slate-200">
          {opponent}
          {activeInnNum === 2 && inn1 ? ` ${inn1.runs}/${inn1.wickets}` : ''}
        </span>
        {activeInn.target !== null && !scorecard?.completed && (
          <span className="text-amber-300">
            NEED {Math.max(0, activeInn.target - activeInn.runs)} FROM{' '}
            {Math.max(0, activeInn.oversPerInnings * 6 - activeInn.legalBalls)} BALLS
          </span>
        )}
        <span className="text-slate-400">
          (CRR: <strong className="text-slate-100">{activeInn.runRate}</strong>
          {activeInn.requiredRunRate !== null && (
            <>
              {' · '}RRR: <strong className="text-slate-100">{activeInn.requiredRunRate}</strong>
            </>
          )}
          )
        </span>
        <span className="hidden text-slate-500 sm:inline">Cycle {match?.cycle ?? 1}</span>
      </div>
    </div>
  );
}

export default function ScoreHeader({ match, scorecard, balls = [], connectionStatus }) {
  const activeInnNum = scorecard?.currentInnings ?? 1;
  const activeInn = scorecard?.innings?.[activeInnNum] ?? scorecard?.innings?.[1];
  const inn1 = scorecard?.innings?.[1];

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const recentBalls = balls.slice(-8);

  const strikerStats = activeInn?.striker ? activeInn.batters?.[activeInn.striker] : null;
  const nonStrikerStats = activeInn?.nonStriker ? activeInn.batters?.[activeInn.nonStriker] : null;
  const bowlerStats = activeInn?.currentBowler ? activeInn.bowlers?.[activeInn.currentBowler] : null;

  const projectedScore =
    activeInn && activeInn.legalBalls > 0
      ? Math.round((activeInn.runs * activeInn.oversPerInnings * 6) / activeInn.legalBalls)
      : null;

  const statusPill =
    connectionStatus === 'connected'
      ? { label: 'LIVE', classes: 'bg-rose-600 text-white shadow-[0_0_12px_rgba(225,29,72,0.55)]' }
      : connectionStatus === 'reconnecting'
        ? { label: 'RECONNECTING...', classes: 'bg-amber-500 text-slate-950' }
        : { label: 'CONNECTING...', classes: 'bg-sky-500 text-slate-950' };

  return (
    <section
      aria-label="Live scoreboard and stadium broadcast"
      className="kb-card overflow-hidden rounded-none p-3.5 sm:p-5"
    >
      {/* Top venue / live pill row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          {match?.title || `Match ${match?.matchId}`} · Cycle {match?.cycle ?? 1} ·{' '}
          {match?.oversPerInnings ?? 20} Overs
        </p>
        <span
          role="status"
          className={`inline-flex items-center gap-1.5 rounded-none px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${statusPill.classes}`}
        >
          <span aria-hidden="true">●</span>
          {statusPill.label}
        </span>
      </div>

      {/* Main score banner */}
      {activeInn ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Batting team */}
            <div className="flex items-center gap-3">
              <TeamCrest shortName={activeInn.battingTeam?.shortName} variant="primary" />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {activeInn.battingTeam?.shortName || `INN ${activeInnNum}`}
                  </span>
                  <span className="text-2xl font-black tabular-nums text-white sm:text-3xl">
                    {activeInn.runs}/{activeInn.wickets}
                  </span>
                </div>
                <p className="text-xs font-semibold tabular-nums text-slate-400">
                  {activeInn.overs} OVERS · {activeInn.battingTeam?.name}
                </p>
              </div>
            </div>

            {/* Opposing team & chase target */}
            <div className="flex items-center gap-3 text-right">
              <div>
                <div className="text-base font-extrabold tracking-tight text-slate-200 sm:text-lg">
                  {activeInn.bowlingTeam?.shortName || 'OPP'}
                  {activeInnNum === 2 && inn1 && (
                    <span className="ml-2 text-sm font-bold tabular-nums text-slate-400">
                      {inn1.runs}/{inn1.wickets}
                    </span>
                  )}
                </div>
                {activeInn.target !== null && !scorecard?.completed ? (
                  <p className="text-[11px] font-semibold tabular-nums text-amber-300 uppercase">
                    Target {activeInn.target} · Need {Math.max(0, activeInn.target - activeInn.runs)}{' '}
                    from {Math.max(0, activeInn.oversPerInnings * 6 - activeInn.legalBalls)} balls
                  </p>
                ) : scorecard?.result ? (
                  <p className="text-xs font-bold text-emerald-300">{scorecard.result}</p>
                ) : (
                  <p className="text-[11px] font-medium text-slate-400 uppercase">
                    Innings {activeInnNum} in progress
                  </p>
                )}
              </div>
              <TeamCrest shortName={activeInn.bowlingTeam?.shortName} variant="secondary" />
            </div>
          </div>

          {/* Metrics strip (CRR · RRR · Projected) */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 rounded-none border border-slate-800/80 bg-[#081020]/70 px-3 py-1.5 text-xs tabular-nums text-slate-400">
            <span>
              CRR: <strong className="text-white">{activeInn.runRate}</strong>
            </span>
            {activeInn.requiredRunRate !== null && (
              <span>
                RRR: <strong className="text-amber-300">{activeInn.requiredRunRate}</strong>
              </span>
            )}
            {projectedScore !== null && activeInnNum === 1 && (
              <span>
                PROJECTED: <strong className="text-sky-300">{projectedScore}</strong>
              </span>
            )}
            <span>
              EXTRAS: <strong className="text-slate-200">{activeInn.extras?.total ?? 0}</strong>
            </span>
          </div>

          {/* Interactive Broadcast Stadium Visualizer */}
          <StadiumVisualizer latestBall={latestBall} />

          {/* Recent deliveries strip */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
            <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Recent:
            </span>
            {recentBalls.length === 0 ? (
              <span className="text-xs text-slate-500">Waiting for deliveries...</span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Recent deliveries">
                {recentBalls.map((b) => {
                  const badge = formatBallBadge(b);
                  return (
                    <span
                      key={b.seq}
                      className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-none px-1.5 text-[11px] font-extrabold tabular-nums ${getRecentBallClass(badge)}`}
                    >
                      {badge === '0' ? '•' : badge}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3-Column Active Batters & Bowler strip */}
          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-none bg-[#081020]/60 px-3 py-2">
              <div className="flex items-center gap-1.5 font-bold text-white">
                <span aria-hidden="true" className="h-2 w-2 rounded-none bg-emerald-400" />
                <span className="truncate">{activeInn.striker || '—'}</span>
              </div>
              <p className="mt-0.5 tabular-nums text-slate-400">
                <strong className="text-slate-100">{strikerStats?.runs ?? 0}*</strong> (
                {strikerStats?.balls ?? 0}b) · {strikerStats?.fours ?? 0}x4 ·{' '}
                {strikerStats?.sixes ?? 0}x6 · SR {strikerStats?.strikeRate ?? '0.00'}
              </p>
            </div>

            <div className="rounded-none bg-[#081020]/60 px-3 py-2">
              <div className="truncate font-bold text-slate-200">
                {activeInn.nonStriker || '—'}
              </div>
              <p className="mt-0.5 tabular-nums text-slate-400">
                <strong className="text-slate-200">{nonStrikerStats?.runs ?? 0}</strong> (
                {nonStrikerStats?.balls ?? 0}b) · {nonStrikerStats?.fours ?? 0}x4 ·{' '}
                {nonStrikerStats?.sixes ?? 0}x6 · SR {nonStrikerStats?.strikeRate ?? '0.00'}
              </p>
            </div>

            <div className="rounded-none bg-[#081020]/60 px-3 py-2">
              <div className="truncate font-bold text-sky-300">
                {activeInn.currentBowler || '—'}
              </div>
              <p className="mt-0.5 tabular-nums text-slate-400">
                {bowlerStats
                  ? `${bowlerStats.overs} - ${bowlerStats.maidens} - ${bowlerStats.runs} - ${bowlerStats.wickets} · Econ ${bowlerStats.economy}`
                  : 'Waiting for over...'}
              </p>
            </div>
          </div>

          {/* Latest ball golden highlight banner matching mockup */}
          {latestBall && (
            <div className="rounded-none border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent px-3.5 py-2.5 text-xs sm:text-sm">
              <span className="font-extrabold tabular-nums text-amber-300">
                {Math.max(0, latestBall.over - 1)}.{latestBall.ballInOver}
              </span>
              <span className="mx-1.5 text-amber-400/70">·</span>
              <span className="font-semibold text-amber-100">
                {latestBall.bowler} to {latestBall.striker}
              </span>
              <span className="mx-1.5 text-amber-400/70">·</span>
              <span className="text-slate-100">
                {latestBall.commentary ||
                  (latestBall.wicket
                    ? `WICKET! ${latestBall.wicket.playerOut} (${latestBall.wicket.kind})`
                    : `${(latestBall.runsBat ?? 0) + (latestBall.extras?.runs ?? 0)} runs`)}
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-400">Waiting for first delivery...</p>
      )}
    </section>
  );
}
