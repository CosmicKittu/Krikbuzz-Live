import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Doodle } from './Doodles.jsx';

export default function AuthModal() {
  const { modalOpen, closeAuthModal, login, signup } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!modalOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signup({ name, email, password });
      } else {
        await login({ email, password });
      }
      setPassword('');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="kb-card w-full max-w-md p-6">
        <div className="flex items-center justify-between">
          <h2 id="auth-modal-title" className="flex items-center gap-2 font-display text-2xl text-ink">
            <Doodle name="bat" className="h-9 w-9" />
            {mode === 'login' ? 'Sign in to Krikbuzz Live' : 'Create Fan Account'}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="rounded-doodle px-2 py-1 text-sm text-ink-soft hover:bg-paper hover:text-ink"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-doodle bg-paper p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-doodle py-1.5 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-leaf text-pen'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-doodle py-1.5 text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-leaf text-pen'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-ink-soft">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={1}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rohit Fan"
                className="mt-1 w-full rounded-doodle border-2 border-ink bg-paper px-3 py-2 text-sm text-ink placeholder-ink-soft"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink-soft">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="mt-1 w-full rounded-doodle border-2 border-ink bg-paper px-3 py-2 text-sm text-ink placeholder-ink-soft"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-ink-soft">
              Password (min 8 chars)
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-doodle border-2 border-ink bg-paper px-3 py-2 text-sm text-ink placeholder-ink-soft"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-doodle border-2 border-coral-deep bg-coral-soft px-3 py-2 text-xs text-coral-deep"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full kb-btn px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
