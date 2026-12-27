import { getKeyMoments, getPerformers } from '@krikbuzz/shared/insights.js';
import { Doodle } from './Doodles.jsx';

const MOMENTS = {
  wicket: { label: 'Wicket', classes: 'text-coral-deep' },
  six: { label: 'Six', classes: 'text-leaf-deep' },
  four: { label: 'Four', classes: 'text-sky-deep' },
};

function Performer({ title, player, figure, detail }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold text-ink-soft">{title}</dt>
      <dd className="mt-0.5">
        <span className="font-display text-3xl tabular-nums">{player ? figure : '–'}</span>
        <span className="block truncate text-sm font-bold">
          {player ? `${player.name} (${player.team})` : 'Nobody yet'}
        </span>
        {player && <span className="block text-xs tabular-nums text-ink-soft">{detail}</span>}
      </dd>
    </div>
  );
}

/** Best players of the match so far, then the latest wickets and boundaries. */
export default function MatchInsights({ scorecard, balls }) {
  const moments = getKeyMoments(balls);
  const { topScorer, bestBowler, mostBoundaries } = getPerformers(scorecard);
  if (!topScorer && !bestBowler && moments.length === 0) return null;

  return (
    <section className="kb-card p-4">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <Doodle name="podium" />
        Top performers
      </h2>
      <dl className="mt-3 grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
        <Performer
          title="Top scorer"
          player={topScorer}
          figure={topScorer?.runs}
          detail={`${topScorer?.balls} balls, SR ${topScorer?.strikeRate}`}
        />
        <Performer
          title="Best bowling"
          player={bestBowler}
          figure={`${bestBowler?.wickets}/${bestBowler?.runs}`}
          detail={`${bestBowler?.overs} overs, econ ${bestBowler?.economy}`}
        />
        <Performer
          title="Most boundaries"
          player={mostBoundaries}
          figure={mostBoundaries?.boundaries}
          detail={`${mostBoundaries?.fours} fours, ${mostBoundaries?.sixes} sixes`}
        />
      </dl>

      {moments.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="text-sm font-extrabold">Key moments</h3>
          <ol className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {moments.map((m) => (
              <li key={m.seq}>
                <span className="tabular-nums text-ink-soft">
                  {m.innings === 2 ? '2nd' : '1st'} {m.overs}
                </span>{' '}
                <strong className={MOMENTS[m.kind].classes}>{MOMENTS[m.kind].label}</strong>{' '}
                {m.player}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
