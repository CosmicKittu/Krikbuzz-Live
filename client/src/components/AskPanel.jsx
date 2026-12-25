import { useState } from 'react';
import { askMatchQuestion } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who is the top scorer?',
  'Who is the top wicket-taker?',
  'What is the current run rate?',
  'What was the last wicket?',
];

export default function AskPanel({ matchId, scorecard, onClose }) {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const activeInnNum = scorecard?.currentInnings ?? 1;
  const activeInn = scorecard?.innings?.[activeInnNum] ?? scorecard?.innings?.[1];

  const topBatter = activeInn
    ? Object.values(activeInn.batters ?? {})
        .filter((b) => b.balls > 0)
        .sort((a, b) => b.runs - a.runs)[0]
    : null;

  async function submitQuestion(qText) {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    const trimmed = qText.trim();
    if (!trimmed) return;

    setAsking(true);
    setError(null);
    try {
      const res = await askMatchQuestion(matchId, { question: trimmed }, token);
      setHistory((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          question: trimmed,
          answer: res.answer,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Could not get an answer');
    } finally {
      setAsking(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <section className="kb-card-glow flex flex-col overflow-hidden rounded-none">
      {/* Header matching "Ask Krikbuzz AI  ● LIVE CONTEXT" */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-sky-400">
            ✦
          </span>
          <h2 className="text-sm font-extrabold text-white">Ask Krikbuzz AI</h2>
          <span className="inline-flex items-center gap-1 rounded-none border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-300 uppercase">
            <span aria-hidden="true">●</span> LIVE CONTEXT
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Krikbuzz AI"
            className="rounded-none px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* LIVE MATCH SUMMARY telemetry card */}
        <div className="rounded-none border border-indigo-400/35 bg-gradient-to-br from-[#132544] via-[#101e3a] to-[#0b1529] p-3.5">
          <p className="text-[10px] font-extrabold tracking-widest text-emerald-300 uppercase">
            Live Match Summary
          </p>
          {activeInn ? (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
              <strong className="text-white">{activeInn.battingTeam?.name}</strong> are{' '}
              <strong className="tabular-nums text-white">
                {activeInn.runs}/{activeInn.wickets}
              </strong>{' '}
              in <strong className="tabular-nums text-white">{activeInn.overs}</strong> overs at a
              run rate of <strong className="tabular-nums text-sky-300">{activeInn.runRate}</strong>
              {activeInn.target !== null
                ? ` chasing ${activeInn.target} (RRR ${activeInn.requiredRunRate})`
                : ''}
              .
              {topBatter
                ? ` ${topBatter.name} leads with ${topBatter.runs} (${topBatter.balls}b, SR ${topBatter.strikeRate}).`
                : ''}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-300">
              Connected to live match telemetry. Waiting for deliveries.
            </p>
          )}
          <p className="mt-2.5 flex items-center gap-1.5 border-t border-slate-700/60 pt-2 text-[11px] font-medium text-emerald-300">
            <span aria-hidden="true">✓</span>
            Verified: Live Ball-by-Ball Telemetry · {activeInn?.overs ?? '0.0'} Ov
          </p>
        </div>

        {/* Conversation history */}
        <div className="max-h-72 space-y-3 overflow-y-auto pr-0.5">
          {history.length === 0 ? (
            <div className="rounded-none border border-slate-800/80 bg-[#081020]/70 p-3.5 text-xs text-slate-400">
              Every answer is computed deterministically from stored balls—numbers are verified
              before display.
            </div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="space-y-2">
                <div className="ml-6 rounded-none border border-sky-500/30 bg-[#152847] px-3 py-2 text-xs text-slate-100">
                  <p>{item.question}</p>
                  <p className="mt-1 text-right text-[10px] text-slate-400">{item.time}</p>
                </div>

                <div className="rounded-none border border-slate-700/80 bg-[#0b1528] p-3 text-xs leading-relaxed text-slate-100">
                  <div className="flex items-start gap-2">
                    <span aria-hidden="true" className="mt-0.5 text-sky-400">
                      ✦
                    </span>
                    <div className="min-w-0 flex-1">
                      <p>{item.answer}</p>
                      <p className="mt-2 flex items-center gap-1 text-[10px] font-medium text-emerald-300">
                        <span aria-hidden="true">✓</span> Verified Data · Krikbuzz Match Engine
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Suggested Questions */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-slate-400">Suggested Questions</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={asking}
                onClick={() => submitQuestion(q)}
                className="rounded-none border border-slate-700/90 bg-[#0a1324] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-sky-400/60 hover:text-white disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-none border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
          >
            {error}
          </p>
        )}

        {/* Bottom input bar matching mockup */}
        {isAuthenticated ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1">
            <label htmlFor="ask-ai-input" className="sr-only">
              Ask about stats, matchups, or overs
            </label>
            <input
              id="ask-ai-input"
              type="text"
              maxLength={300}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about stats, overs, top scorer..."
              className="min-w-0 flex-1 rounded-none border border-slate-700/90 bg-[#070f1e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400/70"
            />
            <button
              type="submit"
              disabled={asking || question.trim().length === 0}
              aria-label="Send question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950 shadow-md shadow-sky-500/20 hover:brightness-110 disabled:opacity-50"
            >
              {asking ? (
                <span className="text-[10px] font-black">...</span>
              ) : (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
                  <path d="M3.105 2.289a.75.75 0 0 0-.826.95l1.414 4.925A1.5 1.5 0 0 0 5.135 9.25h6.115a.75.75 0 0 1 0 1.5H5.135a1.5 1.5 0 0 0-1.442 1.086l-1.414 4.926a.75.75 0 0 0 .826.95 28.896 28.896 0 0 0 15.293-7.154.75.75 0 0 0 0-1.115A28.897 28.897 0 0 0 3.105 2.289Z" />
                </svg>
              )}
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between rounded-none border border-slate-700/80 bg-[#081020] px-3 py-2.5 text-xs text-slate-300">
            <span>Sign in to ask verified AI questions.</span>
            <button
              type="button"
              onClick={openAuthModal}
              className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-3 py-1 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
