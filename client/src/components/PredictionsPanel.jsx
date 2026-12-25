import { useCallback, useEffect, useState } from 'react';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';
import { getMyPredictions, submitPrediction } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

export default function PredictionsPanel({ matchId, cycle, openWindows, leaderboard }) {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [myPredictions, setMyPredictions] = useState([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [submittingKey, setSubmittingKey] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated || !token || !matchId) {
      setMyPredictions([]);
      return;
    }
    setLoadingMine(true);
    try {
      const res = await getMyPredictions(matchId, token);
      setMyPredictions(res.predictions ?? []);
    } catch {
      // Ignore silent refresh errors
    } finally {
      setLoadingMine(false);
    }
  }, [isAuthenticated, token, matchId]);

  useEffect(() => {
    loadMine();
  }, [loadMine, cycle, leaderboard]);

  const primaryWindow = openWindows?.[0] ?? null;

  function findPrediction(innings, over) {
    return myPredictions.find((p) => p.innings === innings && p.over === over);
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
        text: `Locked in "${bucket}" for Innings ${win.innings}, Over ${win.over}!`,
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

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-800 bg-[#0e1a30] p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">Over Predictions</h3>
          <span className="text-[11px] text-slate-400">Exact: 10 pts · Adjacent: 3 pts</span>
        </div>

        {!primaryWindow ? (
          <p className="mt-3 rounded-lg border border-slate-700/80 bg-[#071020] p-3 text-xs text-slate-300">
            Status: <strong>LOCKED</strong> — Waiting for the next prediction window to open.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {openWindows.map((win) => {
              const existing = findPrediction(win.innings, win.over);
              const isLockedOrPicked = Boolean(existing);

              return (
                <div
                  key={`${win.innings}-${win.over}`}
                  className="rounded-xl border border-slate-700/80 bg-[#071020] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      Innings {win.innings} · Over {win.over}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        existing
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {existing ? `Picked: ${existing.bucket}` : 'Open'}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {BUCKETS.map((bucket) => {
                      const key = `${win.innings}:${win.over}:${bucket}`;
                      const pickedThis = existing?.bucket === bucket;
                      return (
                        <button
                          key={bucket}
                          type="button"
                          disabled={isLockedOrPicked || submittingKey !== null}
                          onClick={() => handlePick(win, bucket)}
                          className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                            pickedThis
                              ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                              : 'border-slate-700 bg-[#0e1a30] text-slate-100 hover:border-emerald-400/70 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50'
                          }`}
                        >
                          {submittingKey === key ? 'Saving...' : `${bucket} runs`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!isAuthenticated && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-700/80 bg-[#071020] px-3 py-2 text-xs text-slate-300">
            <span>Sign in to submit over predictions.</span>
            <button
              type="button"
              onClick={openAuthModal}
              className="rounded bg-emerald-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Sign In
            </button>
          </div>
        )}

        {feedback && (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
              feedback.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/60 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {isAuthenticated && myPredictions.length > 0 && (
          <div className="mt-3 border-t border-slate-800 pt-3">
            <h4 className="text-xs font-semibold text-slate-400">
              Your Cycle {cycle} Picks {loadingMine ? '(updating...)' : ''}
            </h4>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {myPredictions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded bg-[#071020] px-2.5 py-1.5 tabular-nums"
                >
                  <span>
                    Inn {p.innings} Ov {p.over}: <strong className="text-white">{p.bucket}</strong>
                  </span>
                  <span className={p.points !== null ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                    {p.points !== null ? `+${p.points} pts` : 'Pending'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-[#0e1a30] p-4">
        <h3 className="text-sm font-bold text-white">Cycle {cycle} Leaderboard</h3>
        {leaderboard.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            No scored predictions in this cycle yet. Predict the next over to take the lead!
          </p>
        ) : (
          <ol className="mt-2.5 divide-y divide-slate-800/80 text-xs">
            {leaderboard.map((entry, idx) => (
              <li
                key={entry.userId}
                className="flex items-center justify-between py-2 text-slate-200"
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-slate-300">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-white">{entry.name}</span>
                </span>
                <span className="font-bold tabular-nums text-emerald-400">
                  {entry.points} pts
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
