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
    <section className="kb-card flex flex-col overflow-hidden rounded-none">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 px-4 py-3">
        <h2 className="text-xs font-extrabold tracking-wider text-sky-300 uppercase">
          Fan Zone Live Chat
        </h2>
        <span className="rounded-none border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
          AI Moderated · 5 msgs / 10s
        </span>
      </div>

      <div className="p-4">
        <div
          className="max-h-[420px] min-h-[240px] space-y-2.5 overflow-y-auto rounded-none border border-slate-800/90 bg-[#081020] p-3.5"
          aria-label="Chat messages"
        >
          {messages.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              No messages yet. Start the match banter!
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className="flex items-start gap-2.5 rounded-none bg-[#0e1a30]/75 px-3 py-2 text-xs leading-relaxed"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-none border border-sky-400/40 bg-sky-500/15 text-[10px] font-bold text-sky-300"
                >
                  {(m.name || 'F').slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-emerald-300">{m.name}</span>
                  <p className="mt-0.5 break-words text-slate-100">{m.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-none border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
          >
            {error}
          </p>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleSubmit} className="mt-3 space-y-1.5">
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
                placeholder="Share your reaction to the match..."
                className="min-w-0 flex-1 rounded-none border border-slate-700/90 bg-[#081020] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400/70"
              />
              <button
                type="submit"
                disabled={sending || text.trim().length === 0}
                className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Send'}
              </button>
            </div>
            <div className="text-right text-[11px] tabular-nums text-slate-400">
              {text.length}/300
            </div>
          </form>
        ) : (
          <div className="mt-3 flex items-center justify-between rounded-none border border-slate-700/80 bg-[#081020] px-3.5 py-2.5 text-xs text-slate-300">
            <span>Sign in to join fan chat.</span>
            <button
              type="button"
              onClick={openAuthModal}
              className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-3 py-1.5 font-bold text-slate-950 hover:brightness-110"
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
