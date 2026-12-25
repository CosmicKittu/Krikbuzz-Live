import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';
import { getMyPredictions, submitPrediction } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { Doodle } from './Doodles.jsx';

function initialsFor(name) {
  return (name || 'F')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getBucketLabel(bucket) {
  if (bucket === '0-5') return '0 – 5 Runs';
  if (bucket === '6-10') return '6 – 10 Runs';
  return '11+ Runs';
}

function computeUserKpis(myPredictions, leaderboard, userId) {
  const scored = myPredictions.filter((p) => p.points !== null);
  const exact = scored.filter((p) => p.points === 10).length;
  const totalPoints = scored.reduce((s, p) => s + (p.points ?? 0), 0);
  const accuracy = scored.length > 0 ? ((exact / scored.length) * 100).toFixed(1) : '0.0';

  // Current streak of scored predictions with points > 0 (counting from latest)
  let streak = 0;
  for (let i = scored.length - 1; i >= 0; i--) {
    if (scored[i].points > 0) streak += 1;
    else break;
  }

  const rankIndex = userId ? leaderboard.findIndex((e) => e.userId === userId) : -1;
  const rank = rankIndex !== -1 ? `#${rankIndex + 1}` : '--';

  return {
    totalPoints,
    accuracy,
    exact,
    scoredCount: scored.length,
    streak,
    rank,
    totalPlayers: leaderboard.length,
  };
}

/**
 * Compact inline prediction card shown inside the Mobile Live feed (matching Screen 3).
 */
export function InlinePredictionCard({ matchId, cycle, scorecard, openWindows, leaderboard }) {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [myPredictions, setMyPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated || !token || !matchId) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await getMyPredictions(matchId, token);
      setMyPredictions(res.predictions ?? []);
    } catch {
      // Ignore silent refresh error
    }
  }, [isAuthenticated, token, matchId]);

  useEffect(() => {
    loadMine();
  }, [loadMine, cycle, leaderboard]);

  const primary = openWindows?.[0] ?? null;
  const battingTeam =
    primary && scorecard?.innings?.[primary.innings]?.battingTeam?.name
      ? scorecard.innings[primary.innings].battingTeam.name
      : scorecard?.teams?.[primary?.innings === 2 ? 1 : 0]?.name || 'the batting team';

  const existing = primary
    ? myPredictions.find((p) => p.innings === primary.innings && p.over === primary.over)
    : null;

  async function handlePick(bucket) {
    if (!primary) return;
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setSubmitting(bucket);
    setFeedback(null);
    try {
      const res = await submitPrediction(
        matchId,
        { innings: primary.innings, over: primary.over, bucket },
        token
      );
      setMyPredictions((prev) => [...prev, res.prediction]);
      setFeedback({ type: 'ok', text: `Locked "${bucket}" for Over ${primary.over}!` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || 'Prediction rejected' });
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <section className="kb-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl">
          <Doodle name="target" />
          Predict the Next Over
        </h2>
        <span className="text-xs font-extrabold text-sun-deep">WIN +10 PTS</span>
      </div>

      {!primary ? (
        <p className="mt-2 rounded-doodle border-2 border-line bg-paper px-3 py-2 text-xs text-ink-soft">
          LOCKED — Waiting for next prediction window.
        </p>
      ) : (
        <>
          <p className="mt-2 text-xs font-semibold text-ink">
            How many runs will {battingTeam} score in Innings {primary.innings}, Over {primary.over}
            ?
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {BUCKETS.map((bucket) => {
              const picked = existing?.bucket === bucket;
              return (
                <button
                  key={bucket}
                  type="button"
                  disabled={Boolean(existing) || submitting !== null}
                  onClick={() => handlePick(bucket)}
                  className={`rounded-doodle border-2 px-2 py-2.5 text-center transition ${
                    picked
                      ? 'border-sky-deep bg-sky-soft text-ink'
                      : 'border-ink bg-card text-ink hover:bg-sun-soft disabled:opacity-50'
                  }`}
                >
                  <div className="text-xs font-extrabold">{bucket}</div>
                  <div className="mt-0.5 text-[11px] text-ink-soft">
                    {picked ? '✓ Picked' : submitting === bucket ? 'Saving...' : '+10 pts'}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {feedback && (
        <p
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`mt-2 rounded-doodle px-2.5 py-1.5 text-xs ${
            feedback.type === 'err'
              ? 'border-2 border-coral-deep bg-coral-soft text-coral-deep'
              : 'border-2 border-leaf-deep bg-leaf-soft text-leaf-deep'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}

/**
 * Full Predictions & Leaderboard Dashboard matching Screen 1.
 */
export default function PredictionsPanel({ matchId, cycle, scorecard, openWindows, leaderboard }) {
  const { user, isAuthenticated, token, openAuthModal } = useAuth();
  const [myPredictions, setMyPredictions] = useState([]);
  const [submittingKey, setSubmittingKey] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated || !token || !matchId) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await getMyPredictions(matchId, token);
      setMyPredictions(res.predictions ?? []);
    } catch {
      // Ignore silent refresh errors
    }
  }, [isAuthenticated, token, matchId]);

  useEffect(() => {
    loadMine();
  }, [loadMine, cycle, leaderboard]);

  const kpis = useMemo(
    () => computeUserKpis(myPredictions, leaderboard, user?.id),
    [myPredictions, leaderboard, user?.id]
  );

  const primaryWindow = openWindows?.[0] ?? null;
  const secondaryWindow = openWindows?.[1] ?? null;

  function findPrediction(innings, over) {
    return myPredictions.find((p) => p.innings === innings && p.over === over);
  }

  function findActualOverRuns(innings, over) {
    const hist = scorecard?.innings?.[innings]?.overHistory ?? [];
    const entry = hist.find((o) => o.over === over);
    return entry ? entry.runs : null;
  }

  async function handlePick(win, bucket) {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    const key = `${win.innings}:${win.over}:${bucket}`;
    setSubmittingKey(key);
    setFeedback(null);
    try {
      const res = await submitPrediction(
        matchId,
        { innings: win.innings, over: win.over, bucket },
        token
      );
      setMyPredictions((prev) => [...prev, res.prediction]);
      setFeedback({
        type: 'success',
        text: `Locked "${getBucketLabel(bucket)}" for Innings ${win.innings}, Over ${win.over}!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Prediction rejected by server',
      });
    } finally {
      setSubmittingKey(null);
    }
  }

  // Real match pulse stats derived strictly from scorecard (no fake percentages)
  const activeInn = scorecard?.innings?.[scorecard?.currentInnings ?? 1] ?? scorecard?.innings?.[1];
  const topBatters = useMemo(() => {
    if (!activeInn) return [];
    const list = Object.values(activeInn.batters ?? {})
      .filter((b) => b.runs > 0)
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 3);
    const total = Math.max(1, activeInn.runs);
    return list.map((b) => ({
      name: b.name,
      runs: b.runs,
      pct: Math.min(100, Math.round((b.runs / total) * 100)),
    }));
  }, [activeInn]);

  const primaryTeamName =
    primaryWindow && scorecard?.teams?.[primaryWindow.innings === 2 ? 1 : 0]?.name
      ? scorecard.teams[primaryWindow.innings === 2 ? 1 : 0].name
      : 'the batting team';

  const primaryExisting = primaryWindow
    ? findPrediction(primaryWindow.innings, primaryWindow.over)
    : null;

  const userRankEntry = user?.id ? leaderboard.find((e) => e.userId === user.id) : null;

  return (
    <div className="space-y-5">
      {/* Top 4 KPI Stat Cards (matching Screen 1) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="kb-card doodle-hover flex items-center gap-3 p-4">
          <Doodle name="trophy" className="h-12 w-12" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
              Total Points
            </p>
            <p className="text-xl font-black tabular-nums text-ink sm:text-2xl">
              {kpis.totalPoints} PTS
            </p>
            <p className="text-xs text-ink-soft">Cycle {cycle} score</p>
          </div>
        </div>

        <div className="kb-card doodle-hover flex items-center gap-3 p-4">
          <Doodle name="target" className="h-12 w-12" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
              Accuracy
            </p>
            <p className="text-xl font-black tabular-nums text-ink sm:text-2xl">
              {kpis.accuracy}%
            </p>
            <p className="text-xs tabular-nums text-ink-soft">
              {kpis.exact} / {kpis.scoredCount} Exact
            </p>
          </div>
        </div>

        <div className="kb-card doodle-hover flex items-center gap-3 p-4">
          <Doodle name="flame" className="h-12 w-12" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
              Current Streak
            </p>
            <p className="text-xl font-black tabular-nums text-ink sm:text-2xl">
              {kpis.streak} IN A ROW
            </p>
            <p className="text-xs text-ink-soft">Scoring overs</p>
          </div>
        </div>

        <div className="kb-card doodle-hover flex items-center gap-3 p-4">
          <Doodle name="podium" className="h-12 w-12" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
              Match Rank
            </p>
            <p className="text-xl font-black tabular-nums text-ink sm:text-2xl">{kpis.rank}</p>
            <p className="text-xs text-ink-soft">
              {kpis.totalPlayers > 0 ? `Of ${kpis.totalPlayers} ranked` : 'Fresh cycle'}
            </p>
          </div>
        </div>
      </div>

      {/* Main 2-column grid matching Screen 1 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Live Over Predictions + Prediction History */}
        <div className="space-y-5 lg:col-span-8">
          <section className="kb-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-line pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl text-ink">
                <Doodle name="bat" />
                Live &amp; Upcoming Over Predictions
              </h2>
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <span className="inline-flex items-center gap-1 rounded-doodle bg-coral px-2 py-0.5 text-[11px] font-extrabold text-ink uppercase">
                  <span aria-hidden="true">●</span> {primaryWindow ? 'LIVE' : 'LOCKED'}
                </span>
                <span className="text-sun-deep">WIN +10 PTS (ADJ +3)</span>
              </div>
            </div>

            {!primaryWindow ? (
              <div className="mt-4 rounded-doodle border-2 border-line bg-paper p-4 text-xs text-ink-soft">
                Status: <strong className="text-sun-deep">LOCKED</strong> — No open prediction
                window right now. The next window opens automatically when the new over begins.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <h3 className="text-sm font-bold text-ink sm:text-base">
                  How many runs will {primaryTeamName} score in Innings {primaryWindow.innings},
                  Over {primaryWindow.over}?
                </h3>

                {/* 3 Option Cards matching Screen 1 */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {BUCKETS.map((bucket) => {
                    const key = `${primaryWindow.innings}:${primaryWindow.over}:${bucket}`;
                    const picked = primaryExisting?.bucket === bucket;
                    return (
                      <button
                        key={bucket}
                        type="button"
                        disabled={Boolean(primaryExisting) || submittingKey !== null}
                        onClick={() => handlePick(primaryWindow, bucket)}
                        className={`group rounded-doodle border-2 p-3.5 text-left transition ${
                          picked
                            ? 'border-sky-deep bg-sky-soft'
                            : 'border-ink bg-card hover:bg-sun-soft disabled:cursor-not-allowed disabled:opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-extrabold text-ink">
                            <span
                              aria-hidden="true"
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-doodle border-2 text-[11px] ${
                                picked
                                  ? 'border-sky-deep bg-sky text-ink'
                                  : 'border-ink text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                            {getBucketLabel(bucket)}
                          </span>
                          <span className="text-xs font-extrabold text-sun-deep">
                            +10 PTS
                          </span>
                        </div>

                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
                          <div
                            className={`h-full rounded-doodle transition-all ${
                              picked ? 'w-full bg-sky' : 'w-1/3 bg-ink-soft/40 group-hover:bg-sun'
                            }`}
                          />
                        </div>

                        <p className="mt-2 text-xs text-ink-soft">
                          {picked
                            ? 'Locked in · Waiting for over end'
                            : submittingKey === key
                              ? 'Submitting...'
                              : 'Adjacent bucket earns +3 pts'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Secondary window (Innings 2 Over 1 during Innings 1) + Upcoming locked pills */}
                <div className="flex flex-wrap items-center gap-2.5 border-t-2 border-dashed border-line pt-3">
                  {secondaryWindow && (
                    <div className="flex flex-wrap items-center gap-2 rounded-doodle border-2 border-sun-deep bg-sun-soft px-3 py-2 text-xs">
                      <span className="font-bold text-sun-deep">
                        Early Open: Inn {secondaryWindow.innings} Over {secondaryWindow.over}
                      </span>
                      {findPrediction(secondaryWindow.innings, secondaryWindow.over) ? (
                        <span className="rounded-doodle bg-leaf-soft px-2 py-0.5 text-xs font-bold text-leaf-deep">
                          Picked:{' '}
                          {findPrediction(secondaryWindow.innings, secondaryWindow.over).bucket}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {BUCKETS.map((b) => (
                            <button
                              key={b}
                              type="button"
                              disabled={submittingKey !== null}
                              onClick={() => handlePick(secondaryWindow, b)}
                              className="rounded-doodle border-2 border-sun-deep bg-paper px-2 py-1 text-xs font-bold text-sun-deep hover:bg-sun-soft disabled:opacity-50"
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {primaryWindow.over + 1 <= (scorecard?.oversPerInnings ?? 20) && (
                    <span className="inline-flex items-center gap-1.5 rounded-doodle border-2 border-line bg-paper px-3 py-2 text-xs text-ink-soft">
                      <Doodle name="lock" className="h-5 w-5" /> Over {primaryWindow.over + 1} · Unlocks Soon
                    </span>
                  )}
                </div>
              </div>
            )}

            {!isAuthenticated && (
              <div className="mt-4 flex items-center justify-between rounded-doodle border-2 border-ink bg-paper px-3.5 py-2.5 text-xs text-ink-soft">
                <span>Sign in to lock in predictions and climb the match leaderboard.</span>
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="kb-btn px-3 py-1.5 font-bold"
                >
                  Sign In
                </button>
              </div>
            )}

            {feedback && (
              <p
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-3 rounded-doodle border-2 px-3.5 py-2 text-xs ${
                  feedback.type === 'error'
                    ? 'border-coral-deep bg-coral-soft text-coral-deep'
                    : 'border-leaf-deep bg-leaf-soft text-leaf-deep'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </section>

          {/* PREDICTION HISTORY table matching Screen 1 */}
          <section className="kb-card overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-dashed border-line px-4 py-3">
              <h2 className="flex items-center gap-2 font-display text-xl text-ink">
                <Doodle name="card" />
                Prediction History
              </h2>
              <span className="text-xs text-ink-soft">Cycle {cycle}</span>
            </div>

            {!isAuthenticated ? (
              <p className="p-5 text-center text-xs text-ink-soft">
                Sign in to track your prediction history and accuracy.
              </p>
            ) : myPredictions.length === 0 ? (
              <p className="p-5 text-center text-xs text-ink-soft">
                No predictions submitted in Cycle {cycle} yet. Pick a bucket above to get started!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-line">
                    {[...myPredictions].reverse().map((p) => {
                      const actualRuns = findActualOverRuns(p.innings, p.over);
                      const statusBadge =
                        p.points === 10
                          ? { label: 'CORRECT', cls: 'bg-leaf text-ink' }
                          : p.points === 3
                            ? { label: 'ADJACENT', cls: 'bg-sun text-ink' }
                            : p.points === 0
                              ? { label: 'MISSED', cls: 'bg-coral text-ink' }
                              : { label: 'PENDING', cls: 'bg-paper text-ink' };

                      return (
                        <tr key={p.id} className="hover:bg-paper">
                          <td className="px-4 py-3 font-bold text-ink">
                            Inn {p.innings} · Over {p.over}
                          </td>
                          <td className="px-3 py-3 text-ink-soft">Runs ({p.bucket})</td>
                          <td className="px-3 py-3 tabular-nums text-ink-soft">
                            {actualRuns !== null ? `Actual: ${actualRuns}` : 'In progress'}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-doodle px-2 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-extrabold tabular-nums ${
                              p.points > 0
                                ? 'text-leaf-deep'
                                : p.points === 0
                                  ? 'text-coral-deep'
                                  : 'text-ink-soft'
                            }`}
                          >
                            {p.points !== null ? `+${p.points} PTS` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols: Leaderboard + Live Match Pulse */}
        <div className="space-y-5 lg:col-span-4">
          <section className="kb-card overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-dashed border-line px-4 py-3">
              <h2 className="flex items-center gap-2 font-display text-xl text-ink">
                <Doodle name="trophy" />
                Leaderboard
              </h2>
              <span className="border-b-2 border-sky-deep pb-0.5 text-xs font-bold text-ink">
                This Match · Cycle {cycle}
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <p className="p-5 text-center text-xs text-ink-soft">
                No scored predictions in Cycle {cycle} yet. Points appear as soon as the first
                predicted over finishes!
              </p>
            ) : (
              <ol className="divide-y divide-line p-2">
                {leaderboard.slice(0, 10).map((entry, idx) => {
                  const isYou = user?.id === entry.userId;
                  const rankMedal =
                    idx === 0
                      ? 'bg-sun text-ink'
                      : idx === 1
                        ? 'bg-line text-ink'
                        : idx === 2
                          ? 'bg-clay text-sun-deep'
                          : 'bg-paper text-ink-soft';
                  return (
                    <li
                      key={entry.userId}
                      className={`flex items-center justify-between gap-2 rounded-doodle px-2.5 py-2.5 ${
                        isYou
                          ? 'border-2 border-sky-deep bg-sky-soft'
                          : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-doodle text-xs font-black ${rankMedal}`}
                        >
                          {idx < 3 ? `#${idx + 1}` : idx + 1}
                        </span>
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-doodle border-2 border-ink bg-paper text-[11px] font-bold text-ink">
                          {initialsFor(entry.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink">
                            {isYou ? `${entry.name} (You)` : entry.name}
                          </p>
                          <p className="text-[11px] text-ink-soft">Cycle {cycle}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold tabular-nums text-ink">
                        {entry.points} PTS
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {isAuthenticated && !userRankEntry && (
              <div className="border-t-2 border-dashed border-line bg-sky-soft px-4 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-deep">You ({user.name})</span>
                  <span className="font-extrabold tabular-nums text-ink">0 PTS</span>
                </div>
              </div>
            )}
          </section>

          {/* Match Pulse card (real current-cycle scorecard share) */}
          <section className="kb-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl text-ink">
                <Doodle name="flame" />
                Live Scoring Pulse
              </h2>
              <span className="text-xs tabular-nums text-ink-soft">
                {activeInn ? `${activeInn.runs}/${activeInn.wickets}` : '—'}
              </span>
            </div>

            {topBatters.length === 0 ? (
              <p className="mt-3 text-xs text-ink-soft">
                Run share will populate once batters score in this innings.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {topBatters.map((b, idx) => (
                  <div key={b.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{b.name}</span>
                      <span className="tabular-nums text-ink-soft">
                        <strong className="text-ink">{b.runs}</strong> runs ({b.pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div
                        style={{ width: `${Math.max(4, b.pct)}%` }}
                        className={`h-full rounded-doodle ${
                          idx === 0
                            ? 'bg-leaf'
                            : idx === 1
                              ? 'bg-sky'
                              : 'bg-sun'
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
