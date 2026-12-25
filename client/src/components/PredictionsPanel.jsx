import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';
import { getMyPredictions, submitPrediction } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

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
    <section className="kb-card rounded-none p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-extrabold tracking-wider text-sky-300 uppercase">
          Predict the Next Over
        </h2>
        <span className="text-[11px] font-extrabold text-amber-300">⚡ WIN +10 PTS</span>
      </div>

      {!primary ? (
        <p className="mt-2 rounded-none border border-slate-800 bg-[#081020] px-3 py-2 text-xs text-slate-400">
          LOCKED — Waiting for next prediction window.
        </p>
      ) : (
        <>
          <p className="mt-2 text-xs font-semibold text-white">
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
                  className={`rounded-none border px-2 py-2.5 text-center transition ${
                    picked
                      ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                      : 'border-slate-700/80 bg-[#0a1426] text-slate-200 hover:border-sky-500/60 disabled:opacity-50'
                  }`}
                >
                  <div className="text-xs font-extrabold">{bucket}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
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
          className={`mt-2 rounded-none px-2.5 py-1.5 text-[11px] ${
            feedback.type === 'err'
              ? 'border border-rose-500/40 bg-rose-950/60 text-rose-200'
              : 'border border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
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
        <div className="kb-card flex items-center gap-3.5 rounded-none p-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-amber-400/30 bg-amber-500/15 text-lg text-amber-300"
          >
            ★
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Total Points
            </p>
            <p className="text-xl font-black tabular-nums text-white sm:text-2xl">
              {kpis.totalPoints} PTS
            </p>
            <p className="text-[11px] text-slate-400">Cycle {cycle} score</p>
          </div>
        </div>

        <div className="kb-card flex items-center gap-3.5 rounded-none p-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-emerald-400/30 bg-emerald-500/15 text-lg text-emerald-300"
          >
            ◎
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Accuracy
            </p>
            <p className="text-xl font-black tabular-nums text-white sm:text-2xl">
              {kpis.accuracy}%
            </p>
            <p className="text-[11px] tabular-nums text-slate-400">
              {kpis.exact} / {kpis.scoredCount} Exact
            </p>
          </div>
        </div>

        <div className="kb-card flex items-center gap-3.5 rounded-none p-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-orange-400/30 bg-orange-500/15 text-lg text-orange-300"
          >
            ▲
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Current Streak
            </p>
            <p className="text-xl font-black tabular-nums text-white sm:text-2xl">
              {kpis.streak} IN A ROW
            </p>
            <p className="text-[11px] text-slate-400">Scoring overs</p>
          </div>
        </div>

        <div className="kb-card flex items-center gap-3.5 rounded-none p-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-sky-400/30 bg-sky-500/15 text-lg text-sky-300"
          >
            #
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Match Rank
            </p>
            <p className="text-xl font-black tabular-nums text-white sm:text-2xl">{kpis.rank}</p>
            <p className="text-[11px] text-slate-400">
              {kpis.totalPlayers > 0 ? `Of ${kpis.totalPlayers} ranked` : 'Fresh cycle'}
            </p>
          </div>
        </div>
      </div>

      {/* Main 2-column grid matching Screen 1 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Live Over Predictions + Prediction History */}
        <div className="space-y-5 lg:col-span-8">
          <section className="kb-card rounded-none p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
              <h2 className="text-xs font-extrabold tracking-wider text-sky-300 uppercase">
                Live &amp; Upcoming Over Predictions
              </h2>
              <div className="flex items-center gap-2.5 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 rounded-none bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                  <span aria-hidden="true">●</span> {primaryWindow ? 'LIVE' : 'LOCKED'}
                </span>
                <span className="text-amber-300">⚡ WIN +10 PTS (ADJ +3)</span>
              </div>
            </div>

            {!primaryWindow ? (
              <div className="mt-4 rounded-none border border-slate-800 bg-[#081020] p-4 text-xs text-slate-300">
                Status: <strong className="text-amber-300">LOCKED</strong> — No open prediction
                window right now. The next window opens automatically when the new over begins.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <h3 className="text-sm font-bold text-white sm:text-base">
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
                        className={`group rounded-none border p-3.5 text-left transition ${
                          picked
                            ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                            : 'border-slate-700/80 bg-[#0b1528] hover:border-sky-500/60 hover:bg-[#10203a] disabled:cursor-not-allowed disabled:opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-extrabold text-white">
                            <span
                              aria-hidden="true"
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-none border text-[10px] ${
                                picked
                                  ? 'border-sky-300 bg-sky-400 text-slate-950'
                                  : 'border-slate-500 text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                            {getBucketLabel(bucket)}
                          </span>
                          <span className="text-[11px] font-extrabold text-amber-300">
                            +10 PTS
                          </span>
                        </div>

                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-none bg-slate-800">
                          <div
                            className={`h-full rounded-none transition-all ${
                              picked ? 'w-full bg-sky-400' : 'w-1/3 bg-slate-600 group-hover:bg-sky-500/60'
                            }`}
                          />
                        </div>

                        <p className="mt-2 text-[11px] text-slate-400">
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
                <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-3">
                  {secondaryWindow && (
                    <div className="flex flex-wrap items-center gap-2 rounded-none border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs">
                      <span className="font-bold text-amber-200">
                        ★ Early Open: Inn {secondaryWindow.innings} Over {secondaryWindow.over}
                      </span>
                      {findPrediction(secondaryWindow.innings, secondaryWindow.over) ? (
                        <span className="rounded-none bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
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
                              className="rounded-none border border-amber-300/40 bg-[#0b1528] px-2 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-500/20 disabled:opacity-50"
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {primaryWindow.over + 1 <= (scorecard?.oversPerInnings ?? 20) && (
                    <span className="inline-flex items-center gap-1.5 rounded-none border border-slate-800 bg-[#081020] px-3 py-2 text-xs text-slate-400">
                      🔒 Over {primaryWindow.over + 1} · Unlocks Soon
                    </span>
                  )}
                </div>
              </div>
            )}

            {!isAuthenticated && (
              <div className="mt-4 flex items-center justify-between rounded-none border border-slate-700/80 bg-[#081020] px-3.5 py-2.5 text-xs text-slate-300">
                <span>Sign in to lock in predictions and climb the match leaderboard.</span>
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-3 py-1.5 font-bold text-slate-950 hover:brightness-110"
                >
                  Sign In
                </button>
              </div>
            )}

            {feedback && (
              <p
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-3 rounded-none border px-3.5 py-2 text-xs ${
                  feedback.type === 'error'
                    ? 'border-rose-500/40 bg-rose-950/60 text-rose-200'
                    : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </section>

          {/* PREDICTION HISTORY table matching Screen 1 */}
          <section className="kb-card overflow-hidden rounded-none">
            <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
              <h2 className="text-xs font-extrabold tracking-wider text-slate-200 uppercase">
                Prediction History
              </h2>
              <span className="text-[11px] text-slate-400">Cycle {cycle}</span>
            </div>

            {!isAuthenticated ? (
              <p className="p-5 text-center text-xs text-slate-400">
                Sign in to track your prediction history and accuracy.
              </p>
            ) : myPredictions.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-400">
                No predictions submitted in Cycle {cycle} yet. Pick a bucket above to get started!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-800/80">
                    {[...myPredictions].reverse().map((p) => {
                      const actualRuns = findActualOverRuns(p.innings, p.over);
                      const statusBadge =
                        p.points === 10
                          ? { label: 'CORRECT', cls: 'bg-emerald-500 text-slate-950' }
                          : p.points === 3
                            ? { label: 'ADJACENT', cls: 'bg-amber-400 text-slate-950' }
                            : p.points === 0
                              ? { label: 'MISSED', cls: 'bg-rose-500 text-white' }
                              : { label: 'PENDING', cls: 'bg-slate-700 text-slate-200' };

                      return (
                        <tr key={p.id} className="hover:bg-slate-800/20">
                          <td className="px-4 py-3 font-bold text-white">
                            Inn {p.innings} · Over {p.over}
                          </td>
                          <td className="px-3 py-3 text-slate-300">Runs ({p.bucket})</td>
                          <td className="px-3 py-3 tabular-nums text-slate-400">
                            {actualRuns !== null ? `Actual: ${actualRuns}` : 'In progress'}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-none px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-extrabold tabular-nums ${
                              p.points > 0
                                ? 'text-emerald-300'
                                : p.points === 0
                                  ? 'text-rose-300'
                                  : 'text-slate-400'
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
          <section className="kb-card overflow-hidden rounded-none">
            <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
              <h2 className="text-xs font-extrabold tracking-wider text-sky-300 uppercase">
                🏆 Leaderboard
              </h2>
              <span className="border-b-2 border-sky-400 pb-0.5 text-[11px] font-bold text-white">
                This Match · Cycle {cycle}
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-400">
                No scored predictions in Cycle {cycle} yet. Points appear as soon as the first
                predicted over finishes!
              </p>
            ) : (
              <ol className="divide-y divide-slate-800/70 p-2">
                {leaderboard.slice(0, 10).map((entry, idx) => {
                  const isYou = user?.id === entry.userId;
                  const rankMedal =
                    idx === 0
                      ? 'bg-amber-400 text-slate-950'
                      : idx === 1
                        ? 'bg-slate-300 text-slate-950'
                        : idx === 2
                          ? 'bg-amber-700 text-amber-100'
                          : 'bg-slate-800 text-slate-300';
                  return (
                    <li
                      key={entry.userId}
                      className={`flex items-center justify-between gap-2 rounded-none px-2.5 py-2.5 ${
                        isYou
                          ? 'border border-sky-400/50 bg-sky-500/15 shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                          : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[11px] font-black ${rankMedal}`}
                        >
                          {idx < 3 ? `#${idx + 1}` : idx + 1}
                        </span>
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none border border-slate-600 bg-slate-800 text-[10px] font-bold text-slate-200">
                          {initialsFor(entry.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {isYou ? `${entry.name} (You)` : entry.name}
                          </p>
                          <p className="text-[10px] text-slate-400">Cycle {cycle}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold tabular-nums text-white">
                        {entry.points} PTS
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {isAuthenticated && !userRankEntry && (
              <div className="border-t border-slate-800/90 bg-sky-500/10 px-4 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-200">You ({user.name})</span>
                  <span className="font-extrabold tabular-nums text-white">0 PTS</span>
                </div>
              </div>
            )}
          </section>

          {/* Match Pulse card (real current-cycle scorecard share) */}
          <section className="kb-card rounded-none p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold tracking-wider text-slate-200 uppercase">
                Live Scoring Pulse
              </h2>
              <span className="text-[11px] tabular-nums text-slate-400">
                {activeInn ? `${activeInn.runs}/${activeInn.wickets}` : '—'}
              </span>
            </div>

            {topBatters.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Run share will populate once batters score in this innings.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {topBatters.map((b, idx) => (
                  <div key={b.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{b.name}</span>
                      <span className="tabular-nums text-slate-400">
                        <strong className="text-white">{b.runs}</strong> runs ({b.pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-none bg-slate-800">
                      <div
                        style={{ width: `${Math.max(4, b.pct)}%` }}
                        className={`h-full rounded-none ${
                          idx === 0
                            ? 'bg-emerald-400'
                            : idx === 1
                              ? 'bg-sky-400'
                              : 'bg-amber-400'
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
