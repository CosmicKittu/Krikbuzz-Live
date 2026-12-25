import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { useTheme } from '../hooks/useTheme.js';
import AuthModal from './AuthModal.jsx';
import { Cloud, Doodle, GroundStrip } from './Doodles.jsx';

const NAV_ITEMS = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predictions', label: 'Predictions' },
  { id: 'chat', label: 'Chat' },
];

export default function Layout({ children }) {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const { isDark, toggleTheme } = useTheme();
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
    <div className="flex min-h-screen flex-col overflow-x-clip pb-14 lg:pb-0">
      <header className="sticky top-0 z-30 border-b-[2.5px] border-ink bg-card">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
          {/* Left: Brand + Desktop Nav */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 text-base font-extrabold tracking-tight text-ink sm:text-lg"
            >
              <Doodle name="ball" className="h-8 w-8" />
              <span className="font-display text-2xl leading-none font-black tracking-wide">
                Krikbuzz <span className="text-coral-deep">Live</span>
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
                      active ? 'text-ink' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <svg
                        viewBox="0 0 60 8"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="absolute right-2 -bottom-0.5 left-2 h-2 w-[calc(100%-1rem)]"
                      >
                        <path
                          d="M2 5q7-6 14 0t14 0 14 0 14 0"
                          fill="none"
                          stroke="var(--color-coral)"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  aria-current={location.pathname === '/admin' ? 'page' : undefined}
                  className="px-3.5 py-2 text-sm font-semibold text-ink-soft hover:text-ink aria-[current=page]:text-ink"
                >
                  Dashboard
                </Link>
              )}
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
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft"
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
                  className="w-56 border-2 border-ink bg-paper py-1.5 pr-3 pl-8 text-xs text-ink placeholder-ink-soft focus:border-ink"
                />
              </div>
            </form>

            <Link
              to="/match/demo"
              className="hidden px-1 text-sm font-bold text-ink-soft hover:text-ink xl:inline-flex"
            >
              Demo match
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Dark mode"
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center hover:bg-sun-soft"
            >
              <Doodle name={isDark ? 'sun' : 'moon'} />
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center bg-sky text-xs font-bold text-pen"
                  title={`${user.name} (${user.role})`}
                >
                  {initials}
                </div>
                <span className="hidden text-xs font-medium text-ink sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="px-1 text-xs font-bold text-ink-soft underline-offset-4 hover:text-ink hover:underline"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="kb-btn px-3.5 py-1.5 text-xs font-bold"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-[1360px] flex-1 px-3 py-4 sm:px-5">
        {children}
      </main>
      <footer className="relative mt-10">
        <Cloud className="doodle-drift absolute -top-6 left-[8%] h-10 w-20" />
        <Cloud className="doodle-drift absolute -top-2 right-[14%] h-8 w-16" />
        <GroundStrip />
      </footer>
      <AuthModal />
    </div>
  );
}
