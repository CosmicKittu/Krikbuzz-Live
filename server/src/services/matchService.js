import { getOpenPredictionWindows, rebuildMatchState } from '@krikbuzz/shared/scoring.js';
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

export async function listMatches() {
  const docs = await Match.find().sort({ status: 1, updatedAt: -1 }).lean();
  return {
    matches: docs.map(serializeMatch),
  };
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
