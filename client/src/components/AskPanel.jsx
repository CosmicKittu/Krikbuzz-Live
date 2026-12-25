import { useEffect, useRef, useState } from 'react';
import { askMatchQuestion } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { Doodle } from './Doodles.jsx';

const SUGGESTED_QUESTIONS = [
  'Who is playing right now?',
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
  const historyRef = useRef(null);

  // Bring the newest question to the top of the scroll area.
  useEffect(() => {
    const list = historyRef.current;
    const newest = list?.lastElementChild;
    if (history.length > 0 && newest) list.scrollTop = newest.offsetTop - list.offsetTop;
  }, [history]);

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
          grounded: res.grounded !== false,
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
    <section className="kb-card-glow flex flex-col overflow-hidden">
      {/* Header matching "Ask Krikbuzz AI  ● LIVE CONTEXT" */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <Doodle name="spark" />
          <h2 className="font-display text-xl text-ink">Ask Krikbuzz AI</h2>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-leaf-deep">
            <span aria-hidden="true">●</span> Live
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Krikbuzz AI"
            className="px-2 py-1 text-xs text-ink-soft hover:bg-paper hover:text-ink"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* LIVE MATCH SUMMARY telemetry card */}
        <div>
          <p className="text-[11px] font-extrabold tracking-widest text-leaf-deep uppercase">
            Live Match Summary
          </p>
          {activeInn ? (
            <p className="mt-1.5 text-xs leading-relaxed text-ink">
              <strong className="text-ink">{activeInn.battingTeam?.name}</strong> are{' '}
              <strong className="tabular-nums text-ink">
                {activeInn.runs}/{activeInn.wickets}
              </strong>{' '}
              in <strong className="tabular-nums text-ink">{activeInn.overs}</strong> overs at a
              run rate of <strong className="tabular-nums text-sky-deep">{activeInn.runRate}</strong>
              {activeInn.target !== null
                ? ` chasing ${activeInn.target} (RRR ${activeInn.requiredRunRate})`
                : ''}
              .
              {topBatter
                ? ` ${topBatter.name} leads with ${topBatter.runs} (${topBatter.balls}b, SR ${topBatter.strikeRate}).`
                : ''}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-ink-soft">
              Connected to live match telemetry. Waiting for deliveries.
            </p>
          )}
          <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-leaf-deep">
            <span aria-hidden="true">✓</span>
            Verified: Live Ball-by-Ball Telemetry · {activeInn?.overs ?? '0.0'} Ov
          </p>
        </div>

        {/* Conversation history */}
        <div ref={historyRef} className="max-h-72 space-y-3 overflow-y-auto pr-2">
          {history.length === 0 ? (
            <div className="border-t border-line pt-3 text-xs text-ink-soft">
              Every answer is computed deterministically from stored balls—numbers are verified
              before display.
            </div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="space-y-2">
                <div className="border-t border-line pt-3 text-sm font-bold text-ink">
                  <p>{item.question}</p>
                  <p className="text-[11px] font-normal text-ink-soft">{item.time}</p>
                </div>

                <div className="text-sm leading-relaxed text-ink">
                  <div className="flex items-start gap-2">
                    <Doodle name="spark" className="h-5 w-5" />
                    <div className="min-w-0 flex-1">
                      <p>{item.answer}</p>
                      {item.grounded && (
                        <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-leaf-deep">
                          <span aria-hidden="true">✓</span> Verified Data · Krikbuzz Match Engine
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Suggested Questions */}
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink-soft">Suggested Questions</p>
          <div className="flex flex-col items-start">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={asking}
                onClick={() => submitQuestion(q)}
                className="py-1 text-left text-sm font-semibold text-sky-deep underline-offset-4 hover:underline disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="border-l-4 border-coral bg-coral-soft px-3 py-2 text-xs text-coral-deep"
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
              className="min-w-0 flex-1 border-2 border-ink bg-paper px-3 py-2 text-xs text-ink placeholder-ink-soft focus:border-ink"
            />
            <button
              type="submit"
              disabled={asking || question.trim().length === 0}
              aria-label="Send question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center kb-btn disabled:opacity-50"
            >
              {asking ? (
                <span className="text-[11px] font-black">...</span>
              ) : (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
                  <path d="M3.105 2.289a.75.75 0 0 0-.826.95l1.414 4.925A1.5 1.5 0 0 0 5.135 9.25h6.115a.75.75 0 0 1 0 1.5H5.135a1.5 1.5 0 0 0-1.442 1.086l-1.414 4.926a.75.75 0 0 0 .826.95 28.896 28.896 0 0 0 15.293-7.154.75.75 0 0 0 0-1.115A28.897 28.897 0 0 0 3.105 2.289Z" />
                </svg>
              )}
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between border-t border-line pt-3 text-sm text-ink-soft">
            <span>Sign in to ask verified AI questions.</span>
            <button
              type="button"
              onClick={openAuthModal}
              className="kb-btn px-3 py-1 text-xs font-bold"
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
