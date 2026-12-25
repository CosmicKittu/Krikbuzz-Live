import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import AuthModal from './AuthModal.jsx';

export default function Layout({ children }) {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();

  return (
    <div className="min-h-screen bg-[#071020] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#071020]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
          <Link to="/" className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white sm:text-lg">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500 text-xs font-black text-slate-950">
              KB
            </span>
            <span>
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2">
            <Link
              to="/match/demo"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 sm:text-sm"
            >
              Demo Live
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-slate-300 sm:inline">
                  {user.name}
                  {user.role === 'admin' ? ' (Admin)' : ''}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-lg border border-slate-700 bg-[#0e1a30] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 sm:text-sm"
              >
                Sign In
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">{children}</main>
      <AuthModal />
    </div>
  );
}
