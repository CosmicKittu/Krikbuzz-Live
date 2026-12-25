import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import ScoreHeader from '../components/ScoreHeader.jsx';
import BallFeed from '../components/BallFeed.jsx';
import ScorecardPanel from '../components/ScorecardPanel.jsx';
import PredictionsPanel from '../components/PredictionsPanel.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import AskPanel from '../components/AskPanel.jsx';

const MOBILE_TABS = [
  { id: 'feed', label: 'Feed' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ask', label: 'Ask AI' },
];

export default function MatchPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('feed');
  const [desktopRightTab, setDesktopRightTab] = useState('predict');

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
      <div className="rounded-2xl border border-slate-800 bg-[#0e1a30] p-8 text-center">
        <p className="text-sm font-semibold text-slate-200">Loading match {id}...</p>
        <p className="mt-1 text-xs text-slate-400">
          Fetching live scorecard, recent deliveries, leaderboard, and fan chat.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-2xl border border-rose-500/40 bg-rose-950/40 p-6 text-center"
      >
        <h1 className="text-lg font-bold text-white">Could not load match</h1>
        <p className="text-sm text-rose-200">{error}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reload}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Retry
          </button>
          <Link
            to="/"
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Back to Matches
          </Link>
        </div>
      </div>
    );
  }

  const cycle = match?.cycle ?? scorecard?.cycle ?? 1;

  return (
    <div className="space-y-4">
      <ScoreHeader
        match={match}
        scorecard={scorecard}
        connectionStatus={connectionStatus}
      />

      {/* Screen-reader live region for wickets & over ends only (not every ball) */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Mobile tab navigation (360px phone first) */}
      <nav
        aria-label="Match sections"
        className="grid grid-cols-5 gap-1 rounded-xl border border-slate-800 bg-[#0e1a30] p-1 lg:hidden"
      >
        {MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-1.5 py-2 text-[11px] font-bold transition ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Mobile single-pane view */}
      <div className="lg:hidden">
        {activeTab === 'feed' && <BallFeed balls={balls} summaries={summaries} />}
        {activeTab === 'scorecard' && <ScorecardPanel scorecard={scorecard} />}
        {activeTab === 'predict' && (
          <PredictionsPanel
            matchId={id}
            cycle={cycle}
            openWindows={openWindows}
            leaderboard={leaderboard}
          />
        )}
        {activeTab === 'chat' && <ChatPanel matchId={id} messages={chatMessages} />}
        {activeTab === 'ask' && <AskPanel matchId={id} />}
      </div>

      {/* Wide desktop broadcast multi-pane layout */}
      <div className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="space-y-5 lg:col-span-7">
          <div className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Live Ball-by-Ball
            </h2>
            <BallFeed balls={balls} summaries={summaries} />
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Full Scorecard
            </h2>
            <ScorecardPanel scorecard={scorecard} />
          </div>
        </div>

        <aside className="sticky top-[195px] space-y-4 lg:col-span-5">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0e1a30] p-1">
            {[
              { id: 'predict', label: 'Predict & Board' },
              { id: 'chat', label: 'Fan Chat' },
              { id: 'ask', label: 'Ask Match' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={desktopRightTab === tab.id}
                onClick={() => setDesktopRightTab(tab.id)}
                className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                  desktopRightTab === tab.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {desktopRightTab === 'predict' && (
            <PredictionsPanel
              matchId={id}
              cycle={cycle}
              openWindows={openWindows}
              leaderboard={leaderboard}
            />
          )}
          {desktopRightTab === 'chat' && <ChatPanel matchId={id} messages={chatMessages} />}
          {desktopRightTab === 'ask' && <AskPanel matchId={id} />}
        </aside>
      </div>
    </div>
  );
}
