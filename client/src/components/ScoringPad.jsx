import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WICKETS_ALLOWED, eligibleBowlers, formatBallBadge } from '@krikbuzz/shared/scoring.js';
import { recordBall, startSimulation, stopSimulation, undoBall } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { DoodleNote } from './Doodles.jsx';

const BALL_TYPES = [
  { id: 'none', label: 'Normal' },
  { id: 'wide', label: 'Wide' },
  { id: 'noball', label: 'No-ball' },
  { id: 'bye', label: 'Bye' },
  { id: 'legbye', label: 'Leg-bye' },
];
const RUNS_LABEL = {
  none: 'Runs off the bat',
  wide: 'Extra runs taken (the 1-run wide is added for you)',
  noball: 'Runs off the bat (the 1-run no-ball is added for you)',
  bye: 'Byes taken',
  legbye: 'Leg-byes taken',
};
const WICKET_LABELS = {
  bowled: 'Bowled',
  caught: 'Caught',
  lbw: 'LBW',
  runout: 'Run out',
  stumped: 'Stumped',
  hitwicket: 'Hit wicket',
};
const TAKES_FIELDER = ['caught', 'stumped', 'runout'];
const SELECT = 'mt-1 block w-full border-2 border-ink bg-paper px-3 py-2 text-sm text-ink';
const NO_WICKET = { kind: '', out: 'striker', fielder: '' };

/** Lets an admin score a match ball by ball. Rules are enforced again by the server. */
export default function ScoringPad({ matchId, simulating, onChanged }) {
  const { token } = useAuth();
  const { loading, error, scorecard, balls, connectionStatus } = useMatchSocket(matchId);
  const [bowlerChoice, setBowlerChoice] = useState('');
  const [type, setType] = useState('none');
  const [wicket, setWicket] = useState(NO_WICKET);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(null);
  const [undoSeq, setUndoSeq] = useState(null);

  if (loading) return <DoodleNote loading>Loading match...</DoodleNote>;
  if (error || !scorecard) {
    return <p role="alert" className="text-sm text-coral-deep">{error || 'Match not available'}</p>;
  }

  const innings = scorecard.innings[scorecard.currentInnings];
  const bowlers = eligibleBowlers(innings);
  const bowler = bowlers.includes(bowlerChoice) ? bowlerChoice : bowlers.length === 1 ? bowlers[0] : '';
  const lastBall = balls.at(-1);
  const isWicket = wicket.kind !== '';
  const isRunOut = wicket.kind === 'runout';
  const fielderMissing = ['caught', 'stumped'].includes(wicket.kind) && !wicket.fielder;
  const blocked = saving || connectionStatus !== 'connected' || !bowler;

  async function run(action) {
    setSaving(true);
    setProblem(null);
    try {
      await action();
      return true;
    } catch (err) {
      setProblem(err.message || 'That did not work. Try again.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveBall(runs) {
    const saved = await run(async () => {
      await recordBall(
        matchId,
        {
          bowler,
          type,
          runs,
          wicket: isWicket
            ? { kind: wicket.kind, out: wicket.out, fielder: wicket.fielder || null }
            : null,
        },
        token
      );
      onChanged();
    });
    if (saved) {
      setType('none');
      setWicket(NO_WICKET);
    }
  }

  function undoLast() {
    run(async () => {
      await undoBall(matchId, undoSeq, token);
      onChanged();
    }).then(() => setUndoSeq(null));
  }

  function toggleAutoPlay() {
    run(async () => {
      await (simulating ? stopSimulation : startSimulation)(matchId, token);
      onChanged();
    });
  }

  function chooseType(next) {
    setType(next);
    if (isWicket && !WICKETS_ALLOWED[next].includes(wicket.kind)) setWicket(NO_WICKET);
  }

  const batter = (name) => {
    const b = innings.batters?.[name];
    return `${name}, ${b?.runs ?? 0} (${b?.balls ?? 0})`;
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-3xl">{scorecard.title}</h2>
          <Link
            to={`/match/${encodeURIComponent(matchId)}`}
            className="text-sm font-bold text-sky-deep underline-offset-4 hover:underline"
          >
            Fan view
          </Link>
        </div>
        <p className="mt-1 text-lg tabular-nums">
          {innings.battingTeam.name}{' '}
          <strong>
            {innings.runs}/{innings.wickets}
          </strong>{' '}
          <span className="text-ink-soft">
            ({innings.overs}/{scorecard.oversPerInnings} ov)
            {innings.target ? ` · target ${innings.target}` : ''}
          </span>
        </p>
        {!scorecard.completed && (
          <p className="text-sm text-ink-soft">
            On strike: <strong className="text-ink">{batter(innings.striker)}</strong> · Other end:{' '}
            {batter(innings.nonStriker)}
          </p>
        )}
        {lastBall && (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft tabular-nums">
            <p>Last balls: {balls.slice(-6).map(formatBallBadge).join(' · ')}</p>
            {!simulating &&
              (undoSeq === lastBall.seq ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={undoLast}
                    className="border-2 border-coral-deep px-2 py-1 font-bold text-coral-deep hover:bg-coral-soft disabled:opacity-50"
                  >
                    Remove the {formatBallBadge(lastBall)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUndoSeq(null)}
                    className="py-1 font-bold text-sky-deep underline-offset-4 hover:underline"
                  >
                    Keep it
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setUndoSeq(lastBall.seq)}
                  className="py-1 font-bold text-sky-deep underline-offset-4 hover:underline"
                >
                  Undo last ball
                </button>
              ))}
          </div>
        )}
      </div>

      {problem && (
        <p role="alert" className="border-l-4 border-coral pl-3 text-sm text-coral-deep">
          {problem}
        </p>
      )}

      {simulating ? (
        <div className="space-y-3">
          <p className="border-l-4 border-sun pl-3 text-sm">
            Auto-play is bowling this match for you. Stop it to score by hand.
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={toggleAutoPlay}
            className="kb-btn px-4 py-2 text-sm font-extrabold"
          >
            Stop auto-play
          </button>
        </div>
      ) : scorecard.completed ? (
        <p className="border-l-4 border-leaf pl-3 text-sm font-bold text-leaf-deep">
          Match finished. {scorecard.result}
        </p>
      ) : (
        <>
          <label className="block text-xs font-medium text-ink-soft">
            Bowler
            <select
              value={bowler}
              disabled={bowlers.length === 1}
              onChange={(e) => setBowlerChoice(e.target.value)}
              className={SELECT}
            >
              <option value="">Choose the bowler for this over</option>
              {bowlers.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="text-xs font-medium text-ink-soft">Type of ball</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {BALL_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={type === t.id}
                  onClick={() => chooseType(t.id)}
                  className={`border-2 border-ink px-3 py-1.5 text-sm font-bold ${
                    type === t.id ? 'bg-sky text-pen' : 'hover:bg-sky-soft'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-ink-soft">
              Wicket
              <select
                value={wicket.kind}
                onChange={(e) => setWicket({ ...NO_WICKET, kind: e.target.value })}
                className={SELECT}
              >
                <option value="">No wicket</option>
                {WICKETS_ALLOWED[type].map((kind) => (
                  <option key={kind} value={kind}>
                    {WICKET_LABELS[kind]}
                  </option>
                ))}
              </select>
            </label>
            {isRunOut && (
              <label className="text-xs font-medium text-ink-soft">
                Who is out
                <select
                  value={wicket.out}
                  onChange={(e) => setWicket({ ...wicket, out: e.target.value })}
                  className={SELECT}
                >
                  <option value="striker">{innings.striker}</option>
                  <option value="nonStriker">{innings.nonStriker}</option>
                </select>
              </label>
            )}
            {TAKES_FIELDER.includes(wicket.kind) && (
              <label className="text-xs font-medium text-ink-soft">
                Fielder{isRunOut ? ' (optional)' : ''}
                <select
                  value={wicket.fielder}
                  onChange={(e) => setWicket({ ...wicket, fielder: e.target.value })}
                  className={SELECT}
                >
                  <option value="">Choose fielder</option>
                  {innings.bowlingTeam.players.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {isWicket && !isRunOut ? (
            <button
              type="button"
              disabled={blocked || fielderMissing}
              onClick={() => saveBall(0)}
              className="kb-btn px-5 py-3 text-base font-extrabold disabled:opacity-50"
            >
              Save wicket
            </button>
          ) : (
            <fieldset disabled={blocked}>
              <legend className="text-xs font-medium text-ink-soft">
                {RUNS_LABEL[type]}. Tap to save the ball.
              </legend>
              <div className="mt-1 grid grid-cols-7 gap-1.5 sm:max-w-md sm:gap-2">
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={n === 0 && (type === 'bye' || type === 'legbye')}
                    onClick={() => saveBall(n)}
                    className="kb-btn py-3 font-display text-2xl leading-none disabled:opacity-50"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <p className="text-sm text-ink-soft">
            Saved balls go straight to fans. Only testing?{' '}
            <button
              type="button"
              disabled={saving}
              onClick={toggleAutoPlay}
              className="font-bold text-sky-deep underline-offset-4 hover:underline"
            >
              Let auto-play bowl
            </button>
          </p>
        </>
      )}
    </div>
  );
}
