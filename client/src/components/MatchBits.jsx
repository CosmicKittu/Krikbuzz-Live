const STATUS = {
  live: { label: '● Live', classes: 'bg-coral text-pen' },
  scheduled: { label: 'Upcoming', classes: 'bg-sun text-pen' },
  completed: { label: 'Finished', classes: 'bg-line text-ink' },
};

export function MatchStatus({ status }) {
  const { label, classes } = STATUS[status] ?? STATUS.scheduled;
  return (
    <span className={`inline-block px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${classes}`}>
      {label}
    </span>
  );
}

/** One line per innings, then the result or a "not started" note. */
export function MatchScores({ match }) {
  const scores = match.scores ?? [];
  if (scores.length === 0) {
    return <p className="mt-1 text-sm text-ink-soft">Not started yet</p>;
  }
  return (
    <div className="mt-2 space-y-0.5 text-sm">
      {scores.map((s) => (
        <p key={s.innings} className="flex justify-between gap-3">
          <span className="min-w-0 truncate">{s.team}</span>
          <span className="shrink-0 tabular-nums">
            <strong>
              {s.runs}/{s.wickets}
            </strong>{' '}
            <span className="text-ink-soft">({s.overs})</span>
          </span>
        </p>
      ))}
      {match.result && <p className="font-bold text-leaf-deep">{match.result}</p>}
    </div>
  );
}
