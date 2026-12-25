import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createRealMatchesRouter } from '../../src/routes/realMatches.js';
import { createRealMatchesService, scoresMatchResult } from '../../src/services/realMatchesService.js';

const NOW = Date.parse('2026-12-25T12:00:00Z');

function event(overrides) {
  return {
    idEvent: '1',
    strTimestamp: '2026-12-24T08:15:00',
    strLeague: 'Big Bash',
    strHomeTeam: 'Melbourne Renegades',
    strAwayTeam: 'Hobart Hurricanes',
    intHomeScore: '154',
    intHomeScoreExtra: '4',
    intAwayScore: '153',
    intAwayScoreExtra: '8',
    strStatus: 'FT',
    strResult: 'Renegades won by 6 wickets',
    strVenue: 'Junction Oval',
    strPostponed: 'no',
    ...overrides,
  };
}

const respond = (events) => async () => ({ ok: true, json: async () => ({ events }) });

describe('real matches service', () => {
  it('normalises, de-duplicates and classifies fixtures', async () => {
    const blank = {
      intHomeScore: null, intHomeScoreExtra: null, intAwayScore: null, intAwayScoreExtra: null,
      strStatus: null, strResult: '',
    };
    const service = createRealMatchesService({
      now: () => NOW,
      fetchImpl: respond([
        event({ idEvent: '3', strTimestamp: '2026-12-26T08:00:00', ...blank, strHomeTeam: 'India Cricket' }),
        event({}),
        event({ idEvent: '2', strTimestamp: '2026-12-25T10:00:00', ...blank }),
        { idEvent: 'broken' },
      ]),
    });
    const { available, matches } = await service.list();
    expect(available).toBe(true);
    expect(matches.map((m) => [m.id, m.state])).toEqual([
      ['1', 'finished'],
      ['2', 'started'],
      ['3', 'upcoming'],
    ]);
    expect(matches[0].startsAt).toBe('2026-12-24T08:15:00.000Z');
    expect(matches[0].home).toEqual({ name: 'Melbourne Renegades', runs: 154, wickets: 4 });
    expect(matches[2].home.name).toBe('India');
  });

  it('hides scores that contradict the result text', async () => {
    const service = createRealMatchesService({
      now: () => NOW,
      fetchImpl: respond([
        event({ intHomeScore: '133', intHomeScoreExtra: '9', intAwayScore: '135', intAwayScoreExtra: '6' }),
      ]),
    });
    const [match] = (await service.list()).matches;
    expect(match.result).toBe('Renegades won by 6 wickets');
    expect([match.home.runs, match.away.runs]).toEqual([null, null]);
  });

  it('checks run margins, wicket margins and DLS results', () => {
    const home = { name: 'Perth Scorchers', runs: 180, wickets: 5 };
    const away = { name: 'Melbourne Stars', runs: 160, wickets: 9 };
    const check = (result, h = home) => scoresMatchResult({ home: h, away, result });
    expect(check('Scorchers won by 20 runs')).toBe(true);
    expect(check('Scorchers won by 21 runs')).toBe(false);
    expect(check('Stars won by 20 runs')).toBe(false);
    expect(check('Scorchers won by 5 wickets')).toBe(true);
    expect(check('Scorchers won by 5 wickets (DLS method)', { ...home, runs: 120 })).toBe(true);
    expect(check('Match tied')).toBe(false);
  });

  it('shares one refresh, caches it, and serves stale data when the provider fails', async () => {
    let time = NOW;
    let up = true;
    const fetchImpl = vi.fn(async () => {
      if (!up) throw new Error('offline');
      return { ok: true, json: async () => ({ events: [event({})] }) };
    });
    const service = createRealMatchesService({ now: () => time, fetchImpl, ttlMs: 1000 });
    await Promise.all([service.list(), service.list(), service.list()]);
    await service.list();
    expect(fetchImpl).toHaveBeenCalledTimes(5);

    up = false;
    time += 1001;
    expect(await service.list()).toMatchObject({ available: true, stale: true, matches: [{ id: '1' }] });
  });

  it('GET answers 200 with available:false when nothing could be loaded', async () => {
    const realMatches = createRealMatchesService({
      now: () => NOW,
      fetchImpl: async () => ({ ok: false, status: 429 }),
    });
    const app = express().use('/api/real-matches', createRealMatchesRouter({ realMatches }));
    const res = await request(app).get('/api/real-matches');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ available: false, matches: [] });
  });
});
