import { useState } from 'react';
import { createMatch } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

const INPUT = 'mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm text-ink placeholder-ink-soft';
const EMPTY_TEAM = { name: '', shortName: '', players: '' };
const TEAM_LABELS = ['Team batting first', 'Team bowling first'];

const splitPlayers = (text) =>
  text
    .split(/[\n,]/)
    .map((p) => p.trim())
    .filter(Boolean);

export default function NewMatchForm({ onCreated }) {
  const { token } = useAuth();
  const [teams, setTeams] = useState([EMPTY_TEAM, EMPTY_TEAM]);
  const [overs, setOvers] = useState('20');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  function updateTeam(index, change) {
    setTeams((prev) => prev.map((t, i) => (i === index ? { ...t, ...change } : t)));
  }

  function fillPlaceholders(index) {
    const prefix = teams[index].shortName.trim().toUpperCase() || `Team ${index + 1}`;
    updateTeam(index, {
      players: Array.from({ length: 11 }, (_, i) => `${prefix} Player ${i + 1}`).join('\n'),
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const squads = teams.map((t) => ({ ...t, players: splitPlayers(t.players) }));
    const wrong = squads.find((t) => t.players.length !== 11);
    if (wrong) {
      setError(`${wrong.name} has ${wrong.players.length} players. Each team needs exactly 11.`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { match } = await createMatch({ teams: squads, oversPerInnings: Number(overs) }, token);
      onCreated(match);
    } catch (err) {
      setError(err.message || 'Could not create the match');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="kb-card space-y-5 p-5">
      <h2 className="font-display text-3xl">New match</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        {teams.map((team, i) => (
          <fieldset key={TEAM_LABELS[i]} className="space-y-3">
            <legend className="text-sm font-extrabold">{TEAM_LABELS[i]}</legend>
            <div className="grid grid-cols-[1fr_6rem] gap-2">
              <label className="text-xs font-medium text-ink-soft">
                Team name
                <input
                  required
                  maxLength={60}
                  value={team.name}
                  onChange={(e) => updateTeam(i, { name: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="text-xs font-medium text-ink-soft">
                Short name
                <input
                  required
                  minLength={2}
                  maxLength={4}
                  value={team.shortName}
                  onChange={(e) => updateTeam(i, { shortName: e.target.value })}
                  className={`${INPUT} uppercase`}
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-ink-soft">
              11 players in batting order, one per line ({splitPlayers(team.players).length}/11)
              <textarea
                required
                rows={11}
                value={team.players}
                onChange={(e) => updateTeam(i, { players: e.target.value })}
                className={INPUT}
              />
            </label>
            <button
              type="button"
              onClick={() => fillPlaceholders(i)}
              className="text-xs font-bold text-sky-deep underline-offset-4 hover:underline"
            >
              Fill with placeholder names
            </button>
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-xs font-medium text-ink-soft">
          Overs per side
          <input
            type="number"
            required
            min={1}
            max={50}
            value={overs}
            onChange={(e) => setOvers(e.target.value)}
            className={`${INPUT} block max-w-28`}
          />
        </label>
        <button type="submit" disabled={saving} className="kb-btn px-5 py-2 text-sm font-extrabold">
          {saving ? 'Creating...' : 'Create match'}
        </button>
      </div>
      {error && (
        <p role="alert" className="border-l-4 border-coral pl-3 text-sm text-coral-deep">
          {error}
        </p>
      )}
    </form>
  );
}
