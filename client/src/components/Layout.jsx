import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import AuthModal from './AuthModal.jsx';

const NAV_ITEMS = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predictions', label: 'Predictions' },
  { id: 'chat', label: 'Chat' },
];

export default function Layout({ children }) {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const isMatchRoute = location.pathname.startsWith('/match/');
  const params = new URLSearchParams(location.search);
  const currentTab = params.get('tab') || 'live';

  function handleNavClick(tabId) {
    if (isMatchRoute) {
      navigate(`${location.pathname}?tab=${tabId}`);
    } else {
      navigate(`/match/demo?tab=${tabId}`);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/match/demo?tab=live&q=${encodeURIComponent(q)}`);
  }

  const initials = (user?.name || 'U')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen pb-16 text-slate-100 lg:pb-6">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#081020]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
          {/* Left: Brand + Desktop Nav */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white sm:text-lg"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-none bg-gradient-to-br from-emerald-400 to-sky-500 text-xs font-black text-slate-950 shadow-md shadow-sky-500/20"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M7.5 6.5c2 3.5 2 7.5 0 11M16.5 6.5c-2 3.5-2 7.5 0 11" />
                </svg>
              </span>
              <span className="flex items-center">
                Krikbuzz
                <span className="ml-1 bg-gradient-to-r from-sky-400 to-cyan-300 bg-clip-text text-transparent">
                  Live
                </span>
                <span
                  aria-hidden="true"
                  className="ml-1 -mt-2.5 inline-block h-1.5 w-1.5 rounded-none bg-emerald-400 shadow-[0_0_8px_#34d399]"
                />
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const active = isMatchRoute && currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative px-3.5 py-2 text-sm font-semibold transition ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute right-2 bottom-0 left-2 h-0.5 rounded-none bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Search, Match Pill, User */}
          <div className="flex items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="hidden lg:block">
              <label htmlFor="global-search" className="sr-only">
                Search players, teams, matches
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500"
                >
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M9 3.5a5.5 5.5 0 1 0 3.473 9.766l3.63 3.63a.75.75 0 1 0 1.06-1.06l-3.63-3.63A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
                <input
                  id="global-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search players, teams, matches..."
                  className="w-56 rounded-none border border-slate-700/80 bg-[#0d1729] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-500/70"
                />
              </div>
            </form>

            <Link
              to="/match/demo"
              className="hidden rounded-none border border-slate-700/80 bg-[#0e1a30] px-3 py-1.5 text-[11px] font-bold tracking-wider text-slate-300 uppercase hover:border-sky-500/50 hover:text-white xl:inline-flex"
            >
              T20 LIVE · DEMO MATCH
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-none border border-sky-400/50 bg-gradient-to-br from-sky-500/30 to-emerald-500/30 text-xs font-bold text-white"
                  title={`${user.name} (${user.role})`}
                >
                  {initials}
                </div>
                <span className="hidden text-xs font-medium text-slate-200 sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-none border border-slate-700/80 bg-[#0e1a30] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="rounded-none bg-gradient-to-r from-sky-500 to-emerald-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-sky-500/20 hover:brightness-110"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-3 py-4 sm:px-5">{children}</main>
      <AuthModal />
    </div>
  );
}
