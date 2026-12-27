import { formatBallBadge } from '@krikbuzz/shared/scoring.js';
import StadiumVisualizer from './StadiumVisualizer.jsx';

function TeamCrest({ shortName, variant = 'primary' }) {
  const styles =
    variant === 'primary'
      ? 'bg-sky text-pen'
      : 'bg-sun text-pen';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center text-xs font-black tracking-tight sm:h-11 sm:w-11 sm:text-sm ${styles}`}
    >
      {(shortName || 'TM').slice(0, 3)}
    </span>
  );
}

function getRecentBallClass(badge) {
  if (badge === 'W') return 'bg-coral text-pen';
  if (badge === '6') return 'bg-leaf text-pen';
  if (badge === '4') return 'bg-sky text-pen';
  if (badge.includes('Wd') || badge.includes('Nb') || badge.includes('B') || badge.includes('Lb')) {
    return 'bg-sun-soft text-sun-deep';
  }
  return 'bg-paper text-ink';
}

/** What a connected fan is looking at: a finished match and an unstarted one are not "live". */
function matchPhase(scorecard) {
  if (scorecard?.completed) return 'FINISHED';
  return scorecard?.innings?.[1]?.legalBalls === 0 && !scorecard.innings[1].startedOvers?.[1]
    ? 'NOT STARTED'
    : 'LIVE';
}

export function LiveScoreTicker({ match, scorecard, connectionStatus }) {
  const activeInnNum = scorecard?.currentInnings ?? 1;
  const activeInn = scorecard?.innings?.[activeInnNum] ?? scorecard?.innings?.[1];
  const inn1 = scorecard?.innings?.[1];

  if (!activeInn) return null;

  const isConnected = connectionStatus === 'connected';
  const opponent = activeInn.bowlingTeam?.shortName || (activeInnNum === 1 ? 'INN2' : 'INN1');

  return (
    <div className="sticky top-[58px] z-20 -mx-3 -mt-4 mb-4 border-b-2 border-ink bg-sun-soft px-3 py-2 sm:-mx-5 sm:px-5">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs tabular-nums">
        <span className="font-extrabold text-ink">
          {activeInn.battingTeam?.shortName} {activeInn.runs}/{activeInn.wickets}
        </span>
        <span className="text-ink-soft">{activeInn.overs} OV</span>
        <span
          role="status"
          className={`inline-flex items-center gap-1 font-bold ${
            isConnected ? 'text-coral-deep' : 'text-sun-deep'
          }`}
        >
          <span aria-hidden="true">●</span>
          {isConnected ? matchPhase(scorecard) : 'RECONNECTING...'}
        </span>
        <span className="text-ink-soft">vs</span>
        <span className="font-bold text-ink">
          {opponent}
          {activeInnNum === 2 && inn1 ? ` ${inn1.runs}/${inn1.wickets}` : ''}
        </span>
        {activeInn.target !== null && !scorecard?.completed && (
          <span className="text-sun-deep">
            NEED {Math.max(0, activeInn.target - activeInn.runs)} FROM{' '}
            {Math.max(0, activeInn.oversPerInnings * 6 - activeInn.legalBalls)} BALLS
          </span>
        )}
        <span className="text-ink-soft">
          (CRR: <strong className="text-ink">{activeInn.runRate}</strong>
          {activeInn.requiredRunRate !== null && (
            <>
              {' · '}RRR: <strong className="text-ink">{activeInn.requiredRunRate}</strong>
            </>
          )}
          )
        </span>
        <span className="hidden text-ink-soft sm:inline">Cycle {match?.cycle ?? 1}</span>
      </div>
    </div>
  );
}

/** Runs made against balls used: the bar ahead of the marker means ahead of the asking rate. */
function ChaseProgress({ innings }) {
  const totalBalls = innings.oversPerInnings * 6;
  const runsPct = Math.min(100, (innings.runs / innings.target) * 100);
  const ballsPct = Math.min(100, (innings.legalBalls / totalBalls) * 100);
  return (
    <div>
      <div
        role="img"
        aria-label={`${innings.runs} of ${innings.target} runs made, ${innings.legalBalls} of ${totalBalls} balls used`}
        className="relative h-3 bg-line"
      >
        <div
          className="h-full bg-leaf transition-[width] duration-300"
          style={{ width: `${runsPct}%` }}
        />
        <span
          className="absolute -top-1 h-5 w-1 -translate-x-1/2 bg-ink transition-[left] duration-300"
          style={{ left: `${ballsPct}%` }}
        />
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-ink-soft" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-4 bg-leaf" /> Runs made ({Math.round(runsPct)}%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-1 bg-ink" /> Balls used ({Math.round(ballsPct)}%)
        </span>
      </p>
    </div>
  );
}

export default function ScoreHeader({
  match,
  scorecard,
  balls = [],
  connectionStatus,
  viewers = null,
}) {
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
      ? {
          label: matchPhase(scorecard),
          classes: matchPhase(scorecard) === 'LIVE' ? 'bg-coral text-pen' : 'bg-sun text-pen',
        }
      : connectionStatus === 'reconnecting'
        ? { label: 'RECONNECTING...', classes: 'bg-sun text-pen' }
        : { label: 'CONNECTING...', classes: 'bg-sky text-pen' };

  return (
    <section
      aria-label="Live scoreboard and stadium broadcast"
      className="kb-card overflow-hidden p-3.5 sm:p-5"
    >
      {/* Top venue / live pill row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-wider text-ink-soft uppercase">
          {match?.title || `Match ${match?.matchId}`} · Cycle {match?.cycle ?? 1} ·{' '}
          {match?.oversPerInnings ?? 20} Overs
        </p>
        <div className="flex items-center gap-3">
          {viewers > 0 && (
            <span className="text-xs font-bold tabular-nums text-ink-soft">{viewers} watching</span>
          )}
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${statusPill.classes}`}
          >
            <span aria-hidden="true">●</span>
            {statusPill.label}
          </span>
        </div>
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
                  <span className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                    {activeInn.battingTeam?.shortName || `INN ${activeInnNum}`}
                  </span>
                  <span className="font-display text-4xl font-black tabular-nums text-ink sm:text-5xl">
                    {activeInn.runs}/{activeInn.wickets}
                  </span>
                </div>
                <p className="text-xs font-semibold tabular-nums text-ink-soft">
                  {activeInn.overs} OVERS · {activeInn.battingTeam?.name}
                </p>
              </div>
            </div>

            {/* Opposing team & chase target */}
            <div className="flex items-center gap-3 text-right">
              <div>
                <div className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                  {activeInn.bowlingTeam?.shortName || 'OPP'}
                  {activeInnNum === 2 && inn1 && (
                    <span className="ml-2 text-sm font-bold tabular-nums text-ink-soft">
                      {inn1.runs}/{inn1.wickets}
                    </span>
                  )}
                </div>
                {activeInn.target !== null && !scorecard?.completed ? (
                  <p className="text-xs font-semibold tabular-nums text-sun-deep uppercase">
                    Target {activeInn.target} · Need {Math.max(0, activeInn.target - activeInn.runs)}{' '}
                    from {Math.max(0, activeInn.oversPerInnings * 6 - activeInn.legalBalls)} balls
                  </p>
                ) : scorecard?.result ? (
                  <p className="text-xs font-bold text-leaf-deep">{scorecard.result}</p>
                ) : (
                  <p className="text-xs font-medium text-ink-soft uppercase">
                    {matchPhase(scorecard) === 'NOT STARTED'
                      ? 'Not started yet'
                      : `Innings ${activeInnNum} in progress`}
                  </p>
                )}
              </div>
              <TeamCrest shortName={activeInn.bowlingTeam?.shortName} variant="secondary" />
            </div>
          </div>

          {activeInn.target !== null && !scorecard?.completed && (
            <ChaseProgress innings={activeInn} />
          )}

          {/* Metrics strip (CRR · RRR · Projected) */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm tabular-nums text-ink-soft">
            <span>
              CRR: <strong className="text-ink">{activeInn.runRate}</strong>
            </span>
            {activeInn.requiredRunRate !== null && (
              <span>
                RRR: <strong className="text-sun-deep">{activeInn.requiredRunRate}</strong>
              </span>
            )}
            {projectedScore !== null && activeInnNum === 1 && (
              <span>
                PROJECTED: <strong className="text-sky-deep">{projectedScore}</strong>
              </span>
            )}
            <span>
              EXTRAS: <strong className="text-ink">{activeInn.extras?.total ?? 0}</strong>
            </span>
          </div>

          {/* Interactive Broadcast Stadium Visualizer */}
          <StadiumVisualizer latestBall={latestBall} />

          {/* Recent deliveries strip */}
          <div className="flex flex-wrap items-center gap-2 border-b-2 border-dashed border-line pb-3">
            <span className="text-xs font-bold tracking-wider text-ink-soft uppercase">
              Recent:
            </span>
            {recentBalls.length === 0 ? (
              <span className="text-xs text-ink-soft">Waiting for deliveries...</span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Recent deliveries">
                {recentBalls.map((b) => {
                  const badge = formatBallBadge(b);
                  return (
                    <span
                      key={b.seq}
                      className={`inline-flex h-7 min-w-[26px] items-center justify-center px-1.5 text-xs font-extrabold tabular-nums ${getRecentBallClass(badge)}`}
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
            <div>
              <div className="flex items-center gap-1.5 font-bold text-ink">
                <span aria-hidden="true" className="h-2.5 w-2.5 bg-leaf" />
                <span className="truncate">{activeInn.striker || '—'}</span>
              </div>
              <p className="mt-0.5 tabular-nums text-ink-soft">
                <strong className="text-ink">{strikerStats?.runs ?? 0}*</strong> (
                {strikerStats?.balls ?? 0}b) · {strikerStats?.fours ?? 0}x4 ·{' '}
                {strikerStats?.sixes ?? 0}x6 · SR {strikerStats?.strikeRate ?? '0.00'}
              </p>
            </div>

            <div>
              <div className="truncate font-bold text-ink">
                {activeInn.nonStriker || '—'}
              </div>
              <p className="mt-0.5 tabular-nums text-ink-soft">
                <strong className="text-ink">{nonStrikerStats?.runs ?? 0}</strong> (
                {nonStrikerStats?.balls ?? 0}b) · {nonStrikerStats?.fours ?? 0}x4 ·{' '}
                {nonStrikerStats?.sixes ?? 0}x6 · SR {nonStrikerStats?.strikeRate ?? '0.00'}
              </p>
            </div>

            <div>
              <div className="truncate font-bold text-sky-deep">
                {activeInn.currentBowler || '—'}
              </div>
              <p className="mt-0.5 tabular-nums text-ink-soft">
                {bowlerStats
                  ? `${bowlerStats.overs} - ${bowlerStats.maidens} - ${bowlerStats.runs} - ${bowlerStats.wickets} · Econ ${bowlerStats.economy}`
                  : 'Waiting for over...'}
              </p>
            </div>
          </div>

          {/* Latest ball golden highlight banner matching mockup */}
          {latestBall && (
            <div className="border-l-4 border-sun pl-3 text-sm">
              <span className="font-extrabold tabular-nums text-sun-deep">
                {Math.max(0, latestBall.over - 1)}.{latestBall.ballInOver}
              </span>
              <span className="mx-1.5 text-sun-deep">·</span>
              <span className="font-semibold text-sun-deep">
                {latestBall.bowler} to {latestBall.striker}
              </span>
              <span className="mx-1.5 text-sun-deep">·</span>
              <span className="text-ink">
                {latestBall.commentary ||
                  (latestBall.wicket
                    ? `WICKET! ${latestBall.wicket.playerOut} (${latestBall.wicket.kind})`
                    : `${(latestBall.runsBat ?? 0) + (latestBall.extras?.runs ?? 0)} runs`)}
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">Waiting for first delivery...</p>
      )}
    </section>
  );
}
