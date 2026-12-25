import { useState } from 'react';
import { postChat } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { Doodle, DoodleNote } from './Doodles.jsx';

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
    <section className="kb-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <Doodle name="chat" />
          Fan Zone Live Chat
        </h2>
        <span className="rounded-doodle border-2 border-leaf-deep bg-leaf-soft px-2.5 py-0.5 text-[11px] font-bold text-leaf-deep">
          AI Moderated · 5 msgs / 10s
        </span>
      </div>

      <div className="p-4">
        <div
          className="max-h-[420px] min-h-[240px] space-y-2.5 overflow-y-auto rounded-doodle border-2 border-line bg-paper p-3.5"
          aria-label="Chat messages"
        >
          {messages.length === 0 ? (
            <div className="py-8 text-sm text-ink-soft">
              <DoodleNote name="chat">No messages yet. Start the match banter!</DoodleNote>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className="flex items-start gap-2.5 rounded-doodle bg-paper px-3 py-2 text-xs leading-relaxed"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-doodle border-2 border-sky-deep bg-sky-soft text-[11px] font-bold text-sky-deep"
                >
                  {(m.name || 'F').slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-leaf-deep">{m.name}</span>
                  <p className="mt-0.5 break-words text-ink">{m.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-doodle border-2 border-coral-deep bg-coral-soft px-3 py-2 text-xs text-coral-deep"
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
                className="min-w-0 flex-1 rounded-doodle border-2 border-ink bg-paper px-3.5 py-2.5 text-sm text-ink placeholder-ink-soft focus:border-ink"
              />
              <button
                type="submit"
                disabled={sending || text.trim().length === 0}
                className="kb-btn px-4 py-2.5 text-xs font-extrabold disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Send'}
              </button>
            </div>
            <div className="text-right text-xs tabular-nums text-ink-soft">
              {text.length}/300
            </div>
          </form>
        ) : (
          <div className="mt-3 flex items-center justify-between rounded-doodle border-2 border-ink bg-paper px-3.5 py-2.5 text-xs text-ink-soft">
            <span>Sign in to join fan chat.</span>
            <button
              type="button"
              onClick={openAuthModal}
              className="kb-btn px-3 py-1.5 font-bold"
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
