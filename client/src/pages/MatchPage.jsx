import { useParams } from 'react-router-dom';
import { useMatchSocket } from '../hooks/useMatchSocket.js';

export default function MatchPage() {
  const { id } = useParams();
  const { status } = useMatchSocket(id, { enabled: false });

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-white">Match: {id}</h1>
          <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
            Feed: {status}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          Live scoreboard, ball feed, over predictions, fan chat, and Ask the Match will connect here.
        </p>
      </header>
      <div aria-live="polite" className="sr-only" />
    </section>
  );
}
