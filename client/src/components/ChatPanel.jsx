import { useState } from 'react';
import { postChat } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

export default function ChatPanel({ matchId, messages }) {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      await postChat(matchId, { text: trimmed }, token);
      setText('');
    } catch (err) {
      setError(err.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex flex-col rounded-xl border border-slate-800 bg-[#0e1a30] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">Fan Chat</h3>
        <span className="text-[11px] text-slate-400">Moderated · 5 msgs / 10s</span>
      </div>

      <div
        className="mt-3 max-h-80 min-h-[180px] space-y-2 overflow-y-auto rounded-lg border border-slate-800 bg-[#071020] p-3"
        aria-label="Chat messages"
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No messages yet. Start the match banter!
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="text-xs leading-relaxed">
              <span className="font-bold text-emerald-400">{m.name}</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span className="break-words text-slate-100">{m.text}</span>
            </div>
          ))
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </p>
      )}

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="mt-3 space-y-2">
          <label htmlFor="chat-input" className="sr-only">
            Send a chat message
          </label>
          <div className="flex gap-2">
            <input
              id="chat-input"
              type="text"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Say something about the match..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#071020] px-3 py-2 text-sm text-white placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={sending || text.trim().length === 0}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {sending ? 'Sending...' : 'Send'}
            </button>
          </div>
          <div className="text-right text-[11px] tabular-nums text-slate-400">
            {text.length}/300
          </div>
        </form>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-700/80 bg-[#071020] px-3 py-2 text-xs text-slate-300">
          <span>Sign in to join fan chat.</span>
          <button
            type="button"
            onClick={openAuthModal}
            className="rounded bg-emerald-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Sign In
          </button>
        </div>
      )}
    </section>
  );
}
