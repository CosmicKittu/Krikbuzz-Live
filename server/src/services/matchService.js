import {
  computeMatchResult,
  getOpenPredictionWindows,
  rebuildMatchState,
} from '@krikbuzz/shared/scoring.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { AppError } from '../errors.js';

const COMPLETED_CYCLES_TO_KEEP = 10;

export function serializeBall(doc) {
  return {
    matchId: doc.matchId,
    seq: doc.seq,
    cycle: doc.cycle,
    innings: doc.innings,
    over: doc.over,
    ballInOver: doc.ballInOver,
    legal: doc.legal,
    striker: doc.striker,
    nonStriker: doc.nonStriker,
    bowler: doc.bowler,
    runsBat: doc.runsBat,
    extras: {
      type: doc.extras?.type ?? 'none',
      runs: doc.extras?.runs ?? 0,
    },
    wicket: doc.wicket
      ? {
          kind: doc.wicket.kind,
          playerOut: doc.wicket.playerOut,
          fielder: doc.wicket.fielder ?? null,
        }
      : null,
    score: doc.score,
    commentary: doc.commentary ?? '',
    ts: doc.ts instanceof Date ? doc.ts.toISOString() : doc.ts,
  };
}

export function serializeMatch(doc) {
  return {
    matchId: doc.matchId,
    title: doc.title,
    teams: doc.teams,
    status: doc.status,
    oversPerInnings: doc.oversPerInnings,
    cycle: doc.cycle,
    lastSeq: doc.lastSeq,
    updatedAt: doc.updatedAt,
  };
}

const LIST_ORDER = { live: 0, scheduled: 1, completed: 2 };

/** Latest score of each innings, read from the snapshot stored on its last ball. */
async function summariseScores(match) {
  const lastBalls = await Promise.all(
    [1, 2].map((innings) =>
      Ball.findOne({ matchId: match.matchId, cycle: match.cycle, innings })
        .sort({ over: -1, seq: -1 })
        .select({ score: 1 })
        .lean()
    )
  );
  const innings = lastBalls.flatMap((ball, i) =>
    ball
      ? [
          {
            innings: i + 1,
            battingTeam: { name: match.teams[i].name },
            runs: ball.score.runs,
            wickets: ball.score.wickets,
            overs: ball.score.overs,
          },
        ]
      : []
  );
  const result =
    match.status === 'completed' && innings.length === 2
      ? computeMatchResult(innings[0], { ...innings[1], completed: true })
      : null;
  return {
    scores: innings.map(({ battingTeam, ...rest }) => ({ team: battingTeam.name, ...rest })),
    result,
  };
}

export async function listMatches() {
  const docs = await Match.find().sort({ updatedAt: -1 }).lean();
  docs.sort((a, b) => LIST_ORDER[a.status] - LIST_ORDER[b.status]);
  return {
    matches: await Promise.all(
      docs.map(async (doc) => ({ ...serializeMatch(doc), ...(await summariseScores(doc)) }))
    ),
  };
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function createMatch({ teams, oversPerInnings }) {
  const base = slugify(`${teams[0].shortName}-vs-${teams[1].shortName}`) || 'match';
  for (let attempt = 1; attempt <= 50; attempt++) {
    try {
      const doc = await Match.create({
        matchId: attempt === 1 ? base : `${base}-${attempt}`,
        title: `${teams[0].name} vs ${teams[1].name}`,
        teams,
        oversPerInnings,
        status: 'scheduled',
      });
      return { match: serializeMatch(doc) };
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  throw new AppError(409, 'MATCH_EXISTS', 'Too many matches between these teams');
}

export async function getMatchOrThrow(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }
  return match;
}

export async function getMatchSnapshot(matchId) {
  const match = await getMatchOrThrow(matchId);
  const balls = await Ball.find({ matchId, cycle: match.cycle }).sort({ seq: 1 }).lean();
  const scorecard = rebuildMatchState(match, balls);
  const lastSeq = Math.max(match.lastSeq ?? 0, balls.length > 0 ? balls[balls.length - 1].seq : 0);

  return {
    match: {
      ...serializeMatch(match),
      lastSeq,
    },
    scorecard,
    lastSeq,
    openWindows: getOpenPredictionWindows(scorecard),
    balls: balls.map(serializeBall),
  };
}

export async function getBallsSince(matchId, since = 0) {
  await getMatchOrThrow(matchId);

  const [oldestDoc, docs] = await Promise.all([
    Ball.findOne({ matchId }).sort({ seq: 1 }).select({ seq: 1 }).lean(),
    Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean(),
  ]);

  return {
    balls: docs.map(serializeBall),
    oldestSeq: oldestDoc ? oldestDoc.seq : null,
  };
}

/**
 * Retention policy (agent.md §6):
 * Prune balls from completed cycles, keeping the latest 10 completed cycles.
 * Never prune the current cycle.
 */
export async function pruneOldCycles(matchId, currentCycle) {
  const cutoffCycle = currentCycle - COMPLETED_CYCLES_TO_KEEP;
  if (cutoffCycle <= 1) return { deletedCount: 0 };
  const result = await Ball.deleteMany({
    matchId,
    cycle: { $lt: cutoffCycle },
  });
  return { deletedCount: result.deletedCount ?? 0 };
}
