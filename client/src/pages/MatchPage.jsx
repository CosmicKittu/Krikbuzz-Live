import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import ScoreHeader, { LiveScoreTicker } from '../components/ScoreHeader.jsx';
import BallFeed from '../components/BallFeed.jsx';
import ChaseChart from '../components/ChaseChart.jsx';
import MatchInsights from '../components/MatchInsights.jsx';
import ScorecardPanel from '../components/ScorecardPanel.jsx';
import PredictionsPanel, { InlinePredictionCard } from '../components/PredictionsPanel.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import AskPanel from '../components/AskPanel.jsx';
import { Doodle, DoodleNote } from '../components/Doodles.jsx';

const BOTTOM_TABS = [
  { id: 'live', label: 'Live', icon: 'ball' },
  { id: 'scorecard', label: 'Scorecard', icon: 'card' },
  { id: 'predictions', label: 'Predictions', icon: 'trophy' },
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'ask', label: 'Ask AI', icon: 'spark' },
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
    viewers,
    announcement,
  } = useMatchSocket(id);

  if (loading) {
    return (
      <div className="kb-card p-10 text-center">
        <DoodleNote loading>
          <p className="font-display text-2xl">Connecting to live match {id}...</p>
          <p className="mt-1 text-sm text-ink-soft">
            Fetching the scorecard, ball-by-ball feed, leaderboard and fan chat.
          </p>
        </DoodleNote>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="kb-card space-y-3 border-coral-deep p-6 text-center"
      >
        <h1 className="text-lg font-bold text-ink">Could not load match</h1>
        <p className="text-sm text-coral-deep">{error}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reload}
            className="kb-btn px-4 py-2 text-xs font-bold"
          >
            Retry
          </button>
          <Link
            to="/"
            className="border-2 border-ink px-4 py-2 text-xs font-semibold text-ink hover:bg-paper"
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
              viewers={viewers}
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

            <MatchInsights scorecard={scorecard} balls={balls} />
            <ChaseChart key={cycle} scorecard={scorecard} />

            <BallFeed balls={balls} summaries={summaries} scorecard={scorecard} />
          </div>

          {/* Desktop Ask Krikbuzz AI persistent right sidebar (matching Screen 2) */}
          <aside className="hidden lg:sticky lg:top-[74px] lg:col-span-4 lg:block">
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
          <aside className="hidden lg:sticky lg:top-[104px] lg:col-span-4 lg:block">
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
          <aside className="hidden lg:sticky lg:top-[104px] lg:col-span-4 lg:block">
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
          className="fixed right-4 bottom-20 z-30 inline-flex items-center gap-1.5 border-2 border-pen bg-leaf px-4 py-2.5 text-xs font-extrabold text-pen hover:bg-leaf lg:hidden"
        >
          <Doodle name="spark" />
          Ask AI
        </button>
      )}

      {/* Mobile Ask AI Drawer Sheet */}
      {mobileAskOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/50 p-2 lg:hidden"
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
        className="fixed right-0 bottom-0 left-0 z-30 border-t-[2.5px] border-ink bg-card lg:hidden"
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
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
                  active ? 'text-sky-deep' : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Doodle name={tab.icon} className={active ? 'h-7 w-7' : 'h-6 w-6'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
