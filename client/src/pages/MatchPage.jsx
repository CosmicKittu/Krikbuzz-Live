import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import ScoreHeader, { LiveScoreTicker } from '../components/ScoreHeader.jsx';
import BallFeed from '../components/BallFeed.jsx';
import ScorecardPanel from '../components/ScorecardPanel.jsx';
import PredictionsPanel, { InlinePredictionCard } from '../components/PredictionsPanel.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import AskPanel from '../components/AskPanel.jsx';

const BOTTOM_TABS = [
  { id: 'live', label: 'Live', icon: '●' },
  { id: 'scorecard', label: 'Scorecard', icon: '▤' },
  { id: 'predictions', label: 'Predictions', icon: '★' },
  { id: 'chat', label: 'Chat', icon: '💬' },
  { id: 'ask', label: 'Ask AI', icon: '✦' },
];

export default function MatchPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [mobileAskOpen, setMobileAskOpen] = useState(false);

  const rawTab = searchParams.get('tab') || 'live';
  const activeTab = ['live', 'scorecard', 'predictions', 'chat', 'ask'].includes(rawTab)
    ? rawTab
    : 'live';

  function selectTab(tabId) {
    setMobileAskOpen(false);
    navigate(`/match/${encodeURIComponent(id)}?tab=${tabId}`, { replace: true });
  }

  const {
    loading,
    error,
    reload,
    connectionStatus,
    match,
    scorecard,
    balls,
    openWindows,
    leaderboard,
    chatMessages,
    summaries,
    announcement,
  } = useMatchSocket(id);

  if (loading) {
    return (
      <div className="kb-card rounded-none p-10 text-center">
        <p className="text-sm font-bold text-white">Connecting to live match {id}...</p>
        <p className="mt-1 text-xs text-slate-400">
          Hydrating scorecard, ball-by-ball feed, leaderboard, and fan chat.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="kb-card space-y-3 rounded-none border-rose-500/40 p-6 text-center"
      >
        <h1 className="text-lg font-bold text-white">Could not load match</h1>
        <p className="text-sm text-rose-200">{error}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reload}
            className="rounded-none bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Retry
          </button>
          <Link
            to="/"
            className="rounded-none border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Back to Matches
          </Link>
        </div>
      </div>
    );
  }

  const cycle = match?.cycle ?? scorecard?.cycle ?? 1;

  return (
    <div>
      {/* Screen-reader live region for wickets & over ends only (not every ball) */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Compact sticky score ticker when viewing Predictions / Scorecard / Chat / Ask */}
      {activeTab !== 'live' && (
        <LiveScoreTicker
          match={match}
          scorecard={scorecard}
          connectionStatus={connectionStatus}
        />
      )}

      {/* VIEW 1: LIVE BROADCAST (Screen 2 on Desktop, Screen 3 on Mobile) */}
      {activeTab === 'live' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-8">
            <ScoreHeader
              match={match}
              scorecard={scorecard}
              balls={balls}
              connectionStatus={connectionStatus}
            />

            {/* Inline Quick Prediction card on mobile (matching Screen 3) */}
            <div className="lg:hidden">
              <InlinePredictionCard
                matchId={id}
                cycle={cycle}
                scorecard={scorecard}
                openWindows={openWindows}
                leaderboard={leaderboard}
              />
            </div>

            <BallFeed balls={balls} summaries={summaries} />
          </div>

          {/* Desktop Ask Krikbuzz AI persistent right sidebar (matching Screen 2) */}
          <aside className="hidden lg:sticky lg:top-[68px] lg:col-span-4 lg:block">
            <AskPanel matchId={id} scorecard={scorecard} />
          </aside>
        </div>
      )}

      {/* VIEW 2: PREDICTIONS & LEADERBOARD DASHBOARD (Screen 1) */}
      {activeTab === 'predictions' && (
        <PredictionsPanel
          matchId={id}
          cycle={cycle}
          scorecard={scorecard}
          openWindows={openWindows}
          leaderboard={leaderboard}
        />
      )}

      {/* VIEW 3: FULL SCORECARD */}
      {activeTab === 'scorecard' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <ScorecardPanel scorecard={scorecard} />
          </div>
          <aside className="hidden lg:sticky lg:top-[116px] lg:col-span-4 lg:block">
            <AskPanel matchId={id} scorecard={scorecard} />
          </aside>
        </div>
      )}

      {/* VIEW 4: FAN CHAT */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <ChatPanel matchId={id} messages={chatMessages} />
          </div>
          <aside className="hidden lg:sticky lg:top-[116px] lg:col-span-4 lg:block">
            <AskPanel matchId={id} scorecard={scorecard} />
          </aside>
        </div>
      )}

      {/* VIEW 5: ASK AI FULL TAB (mobile direct tab) */}
      {activeTab === 'ask' && (
        <div className="mx-auto max-w-2xl">
          <AskPanel matchId={id} scorecard={scorecard} />
        </div>
      )}

      {/* Floating Ask AI FAB button on Mobile Live view (matching Screen 3) */}
      {activeTab === 'live' && !mobileAskOpen && (
        <button
          type="button"
          onClick={() => setMobileAskOpen(true)}
          className="fixed right-4 bottom-20 z-30 inline-flex items-center gap-1.5 rounded-none bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/35 hover:brightness-110 lg:hidden"
        >
          <span aria-hidden="true">✦</span>
          Ask AI
        </button>
      )}

      {/* Mobile Ask AI Drawer Sheet */}
      {mobileAskOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-950/80 p-2 backdrop-blur-sm lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Ask Krikbuzz AI"
        >
          <div className="max-h-[85vh] w-full overflow-y-auto">
            <AskPanel
              matchId={id}
              scorecard={scorecard}
              onClose={() => setMobileAskOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation Bar (matching Screen 3) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-800/90 bg-[#081020]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 px-1 py-1.5">
          {BOTTOM_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => selectTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-none py-1 text-[10px] font-bold transition ${
                  active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-none bg-emerald-400 shadow-[0_0_6px_#34d399]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
