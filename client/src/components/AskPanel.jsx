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

export default function AskPanel({ matchId }) {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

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
        { id: `${Date.now()}-${Math.random()}`, question: trimmed, answer: res.answer },
        ...prev,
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
    <section className="rounded-xl border border-slate-800 bg-[#0e1a30] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">Ask the Match</h3>
        <span className="text-[11px] text-emerald-300">Verified Match Data</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Every stat is computed directly from stored balls—numbers are never guessed.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking}
            onClick={() => submitQuestion(q)}
            className="rounded-full border border-slate-700 bg-[#071020] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-400/70 hover:text-white disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <label htmlFor="ask-input" className="sr-only">
            Ask a question about the match
          </label>
          <input
            id="ask-input"
            type="text"
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How many runs in over 3?"
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#071020] px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length === 0}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {asking ? 'Asking...' : 'Ask'}
          </button>
        </form>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-700/80 bg-[#071020] px-3 py-2 text-xs text-slate-300">
          <span>Sign in to ask verified match questions.</span>
          <button
            type="button"
            onClick={openAuthModal}
            className="rounded bg-emerald-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Sign In
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </p>
      )}

      <div className="mt-3 space-y-2.5">
        {history.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-[#071020] p-4 text-center text-xs text-slate-400">
            Tap a suggestion or ask about scores, run rates, players, or overs.
          </p>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="rounded-lg border border-slate-800 bg-[#071020] p-3 text-xs"
            >
              <p className="font-semibold text-slate-300">Q: {item.question}</p>
              <p className="mt-1.5 leading-relaxed text-emerald-200">{item.answer}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
