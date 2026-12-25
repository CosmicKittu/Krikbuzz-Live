import { createInitialMatchState } from '@krikbuzz/shared/scoring.js';
import { templateCommentary } from '../src/ai/commentary.js';
import { Ball } from '../src/models/Ball.js';
import { Match } from '../src/models/Match.js';
import { createSeededRng, generateNextBall } from '../src/simulator/engine.js';

/** The sample match that keeps playing on its own, next to `demo`. */
export const LIVE_SAMPLE_ID = 'sample-live';

// Invented teams and players, so no real person is given made-up figures.
const team = (name, shortName, players) => ({ name, shortName, players: players.split(', ') });

const CHENNAI = team('Chennai Comets', 'CHE', 'A. Raman, K. Selvan, D. Moorthy, P. Iyengar, S. Balan, V. Kannan, J. Mathew, R. Pillai, T. Arasu, N. Velu, G. Durai');
const KOLKATA = team('Kolkata Tigers', 'KOL', 'S. Banerjee, A. Dutta, R. Ghosh, P. Sen, M. Bose, T. Mondal, D. Paul, K. Saha, B. Roy, J. Das, N. Mitra');
const DELHI = team('Delhi Dynamos', 'DEL', 'V. Chauhan, R. Malik, A. Sethi, K. Bhatia, N. Arora, P. Tyagi, S. Rawat, M. Gill, H. Bisht, D. Negi, L. Yadav');
const PUNJAB = team('Punjab Royals', 'PUN', 'G. Sandhu, H. Dhillon, J. Brar, A. Sidhu, M. Grewal, K. Bajwa, P. Mann, S. Virk, T. Gill, R. Cheema, B. Sekhon');
const JAIPUR = team('Jaipur Jets', 'JAI', 'R. Rathore, V. Shekhawat, A. Meena, K. Joshi, S. Bhati, M. Gurjar, P. Soni, D. Saini, N. Jangid, H. Purohit, L. Vyas');
const LUCKNOW = team('Lucknow Legends', 'LKO', 'A. Rizvi, S. Tripathi, M. Srivastava, R. Awasthi, K. Dwivedi, F. Naqvi, P. Shukla, V. Nigam, I. Khan, T. Bajpai, N. Rastogi');

const SAMPLES = [
  {
    matchId: 'sample-result',
    teams: [CHENNAI, KOLKATA],
    oversPerInnings: 10,
    status: 'completed',
    seed: 2026,
    until: (state) => state.completed,
  },
  {
    matchId: LIVE_SAMPLE_ID,
    teams: [DELHI, PUNJAB],
    oversPerInnings: 10,
    status: 'live',
    seed: 77,
    until: (state) => (state.innings[2]?.legalBalls ?? 0) >= 20,
  },
  {
    matchId: 'sample-upcoming',
    teams: [JAIPUR, LUCKNOW],
    oversPerInnings: 20,
    status: 'scheduled',
    seed: 1,
    until: () => true,
  },
];

function playUntil(match, seed, until) {
  const rng = createSeededRng(seed);
  const balls = [];
  let state = createInitialMatchState(match);
  while (!until(state)) {
    const step = generateNextBall(state, rng);
    balls.push({ ...step.ball, commentary: templateCommentary(step.ball) });
    state = step.nextState;
  }
  return balls;
}

/** One finished, one in-progress and one upcoming match. Existing matches are left alone. */
export async function seedSampleMatches() {
  for (const { seed, until, ...sample } of SAMPLES) {
    if (await Match.exists({ matchId: sample.matchId })) continue;

    const match = {
      ...sample,
      title: `${sample.teams[0].name} vs ${sample.teams[1].name}`,
      cycle: 1,
    };
    const balls = playUntil(match, seed, until);
    if (balls.length > 0) {
      // Upserts, so a seed interrupted half-way can simply run again.
      await Ball.bulkWrite(
        balls.map((ball) => ({
          updateOne: {
            filter: { matchId: ball.matchId, seq: ball.seq },
            update: { $setOnInsert: ball },
            upsert: true,
          },
        }))
      );
    }
    await Match.updateOne(
      { matchId: match.matchId },
      { $setOnInsert: { ...match, lastSeq: balls.length } },
      { upsert: true }
    );
  }
}
