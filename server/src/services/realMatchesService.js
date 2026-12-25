import { z } from 'zod';
import { config } from '../config.js';

const BASE_URL = 'https://www.thesportsdb.com/api/v1/json';
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_OFFSETS = [-2, -1, 0, 1, 2];
const FINISHED = new Set(['FT', 'AOT', 'AET', 'Match Finished']);

const optionalText = z.string().nullish().transform((v) => v?.trim() || null);
const optionalInt = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined || v === '' ? null : Number(v)))
  .refine((n) => n === null || (Number.isInteger(n) && n >= 0));

const eventSchema = z.object({
  idEvent: z.string().min(1),
  strTimestamp: z.string().min(1),
  strLeague: optionalText,
  strHomeTeam: z.string().min(1),
  strAwayTeam: z.string().min(1),
  intHomeScore: optionalInt,
  intHomeScoreExtra: optionalInt,
  intAwayScore: optionalInt,
  intAwayScoreExtra: optionalInt,
  strStatus: optionalText,
  strResult: optionalText,
  strVenue: optionalText,
  strPostponed: optionalText,
});

/**
 * The provider sometimes swaps home and away scores. Returns true only when the
 * scores can be reconciled with the result text ("X won by N runs|wickets").
 */
export function scoresMatchResult({ home, away, result }) {
  const m = /^(.*?) won by (\d+) (run|wicket)/i.exec(result ?? '');
  if (!m) return false;
  const [, winnerName, marginText, unit] = m;
  const named = (team) => team.name.toLowerCase().includes(winnerName.trim().toLowerCase());
  if (named(home) === named(away)) return false;
  const [winner, loser] = named(home) ? [home, away] : [away, home];
  if (winner.runs === null || loser.runs === null) return false;

  const margin = Number(marginText);
  const revisedTarget = /DLS|D\/L/i.test(result);
  if (unit.toLowerCase() === 'run') {
    return revisedTarget || winner.runs - loser.runs === margin;
  }
  if (winner.wickets !== null && winner.wickets !== 10 - margin) return false;
  return revisedTarget || winner.runs > loser.runs;
}

function normaliseEvent(event, now) {
  // Provider timestamps are UTC but carry no zone suffix.
  const startsAt = new Date(
    /Z|[+-]\d\d:?\d\d$/.test(event.strTimestamp) ? event.strTimestamp : `${event.strTimestamp}Z`
  );
  if (Number.isNaN(startsAt.getTime())) return null;

  const team = (name, runs, wickets) => ({ name: name.replace(/ Cricket$/, ''), runs, wickets });
  let home = team(event.strHomeTeam, event.intHomeScore, event.intHomeScoreExtra);
  let away = team(event.strAwayTeam, event.intAwayScore, event.intAwayScoreExtra);

  let state;
  if (event.strPostponed?.toLowerCase() === 'yes') state = 'postponed';
  else if (FINISHED.has(event.strStatus) || event.strResult) state = 'finished';
  else if (startsAt.getTime() > now) state = 'upcoming';
  else state = 'started';

  if (!scoresMatchResult({ home, away, result: event.strResult })) {
    home = { ...home, runs: null, wickets: null };
    away = { ...away, runs: null, wickets: null };
  }

  return {
    id: event.idEvent,
    league: event.strLeague,
    venue: event.strVenue,
    startsAt: startsAt.toISOString(),
    state,
    result: event.strResult,
    home,
    away,
  };
}

/**
 * Real-world fixtures and results from TheSportsDB. Responses are cached and
 * concurrent callers share one refresh, so any number of fans costs at most five
 * upstream calls per `ttlMs` (the free tier allows 30 a minute).
 */
export function createRealMatchesService({
  fetchImpl = (...args) => fetch(...args),
  apiKey = config.sportsDbApiKey,
  ttlMs = 10 * 60 * 1000,
  retryMs = 60 * 1000,
  timeoutMs = 6000,
  now = Date.now,
} = {}) {
  let cached = null;
  let nextRefreshAt = 0;
  let inFlight = null;

  async function fetchDay(date) {
    const url = `${BASE_URL}/${encodeURIComponent(apiKey)}/eventsday.php?d=${date}&s=Cricket`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`TheSportsDB responded ${res.status}`);
    const body = await res.json();
    return Array.isArray(body?.events) ? body.events : [];
  }

  async function refresh() {
    const at = now();
    const dates = DAY_OFFSETS.map((d) => new Date(at + d * DAY_MS).toISOString().slice(0, 10));
    const settled = await Promise.allSettled(dates.map(fetchDay));
    const failed = settled.filter((r) => r.status === 'rejected');

    if (failed.length === settled.length) {
      if (config.nodeEnv !== 'test') {
        console.error('[real-matches] refresh failed:', failed[0].reason?.message);
      }
      nextRefreshAt = at + retryMs;
      // Keep serving the previous list, marked stale, rather than nothing.
      cached = cached
        ? { ...cached, stale: true }
        : { available: false, stale: false, updatedAt: null, matches: [] };
      return cached;
    }

    const byId = new Map();
    for (const raw of settled.flatMap((r) => r.value ?? [])) {
      const parsed = eventSchema.safeParse(raw);
      const match = parsed.success ? normaliseEvent(parsed.data, at) : null;
      if (match) byId.set(match.id, match);
    }
    nextRefreshAt = at + (failed.length > 0 ? retryMs : ttlMs);
    cached = {
      available: true,
      stale: false,
      updatedAt: new Date(at).toISOString(),
      matches: [...byId.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    };
    return cached;
  }

  return {
    async list() {
      if (cached && now() < nextRefreshAt) return cached;
      inFlight ??= refresh().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
  };
}
