import mongoose from 'mongoose';
import { bucketFor, pointsFor } from '@krikbuzz/shared/buckets.js';
import { isOverOpenForPrediction, rebuildMatchState } from '@krikbuzz/shared/scoring.js';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { User } from '../models/User.js';
import { AppError } from '../errors.js';
import { getMatchOrThrow } from './matchService.js';

export async function submitPrediction({ matchId, userId, innings, over, bucket }) {
  const match = await getMatchOrThrow(matchId);

  if (over > match.oversPerInnings) {
    throw new AppError(
      400,
      'INVALID_OVER',
      `Over must be between 1 and ${match.oversPerInnings}`
    );
  }

  const cycle = match.cycle;

  // Lock check #1: has the first ball (legal or not) of this over already been generated?
  const existingBall = await Ball.findOne({ matchId, cycle, innings, over })
    .sort({ seq: 1 })
    .select({ seq: 1, ts: 1 })
    .lean();

  if (existingBall) {
    throw new AppError(
      409,
      'OVER_LOCKED',
      `Innings ${innings} over ${over} has already started and is locked`
    );
  }

  // Verify the requested over is currently open per prediction window rules
  const cycleBalls = await Ball.find({ matchId, cycle }).sort({ seq: 1 }).lean();
  const state = rebuildMatchState(match, cycleBalls);
  if (!isOverOpenForPrediction(state, innings, over)) {
    throw new AppError(
      409,
      'OVER_LOCKED',
      `Innings ${innings} over ${over} is not currently open for predictions`
    );
  }

  let prediction;
  try {
    prediction = await Prediction.create({
      matchId,
      cycle,
      innings,
      over,
      userId: new mongoose.Types.ObjectId(userId),
      bucket,
      points: null,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        409,
        'DUPLICATE_PREDICTION',
        `You already submitted a prediction for innings ${innings} over ${over}`
      );
    }
    throw err;
  }

  // Lock check #2 (closes the race between lock check #1 and insert):
  // If the first ball of this over arrived concurrently, delete and reject with 409.
  const raceBall = await Ball.findOne({ matchId, cycle, innings, over })
    .sort({ seq: 1 })
    .select({ seq: 1, ts: 1 })
    .lean();

  if (raceBall) {
    await Prediction.deleteOne({ _id: prediction._id });
    throw new AppError(
      409,
      'OVER_LOCKED',
      `Innings ${innings} over ${over} locked while submitting prediction`
    );
  }

  return {
    prediction: {
      id: String(prediction._id),
      matchId: prediction.matchId,
      cycle: prediction.cycle,
      innings: prediction.innings,
      over: prediction.over,
      bucket: prediction.bucket,
      points: prediction.points,
      createdAt: prediction.createdAt,
    },
  };
}

/**
 * Idempotently score all predictions for a completed (or innings-ended) over.
 * Ignores predictions created after the over's first ball timestamp.
 */
export async function scoreOverPredictions({ matchId, cycle, innings, over }) {
  const overBalls = await Ball.find({ matchId, cycle, innings, over })
    .sort({ seq: 1 })
    .lean();

  if (overBalls.length === 0) {
    return { scoredCount: 0, actualBucket: null, overRuns: 0 };
  }

  const firstBallTs = new Date(overBalls[0].ts).getTime();
  const overRuns = overBalls.reduce(
    (sum, b) => sum + (b.runsBat ?? 0) + (b.extras?.runs ?? 0),
    0
  );
  const actualBucket = bucketFor(overRuns);

  const predictions = await Prediction.find({ matchId, cycle, innings, over }).lean();
  if (predictions.length === 0) {
    return { scoredCount: 0, actualBucket, overRuns };
  }

  const ops = [];
  for (const pred of predictions) {
    const predTs = new Date(pred.createdAt).getTime();
    // Ignore predictions created after the over's first ball
    if (predTs > firstBallTs) {
      continue;
    }
    const pts = pointsFor(pred.bucket, actualBucket);
    ops.push({
      updateOne: {
        filter: { _id: pred._id },
        update: { $set: { points: pts } },
      },
    });
  }

  if (ops.length > 0) {
    await Prediction.bulkWrite(ops);
  }

  return {
    scoredCount: ops.length,
    actualBucket,
    overRuns,
  };
}

/** Mark an over's predictions as not scored yet, after one of its balls was undone. */
export async function clearOverPoints({ matchId, cycle, innings, over }) {
  await Prediction.updateMany({ matchId, cycle, innings, over }, { $set: { points: null } });
}

/**
 * Sum prediction points for the CURRENT cycle only, highest first.
 */
export async function getLeaderboard(matchId) {
  const match = await getMatchOrThrow(matchId);

  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId,
        cycle: match.cycle,
        points: { $ne: null },
      },
    },
    {
      $group: {
        _id: '$userId',
        points: { $sum: '$points' },
      },
    },
    {
      $sort: { points: -1, _id: 1 },
    },
  ]);

  if (rows.length === 0) {
    return { leaderboard: [] };
  }

  const userIds = rows.map((r) => r._id);
  const users = await User.find({ _id: { $in: userIds } })
    .select({ name: 1 })
    .lean();
  const nameById = new Map(users.map((u) => [String(u._id), u.name]));

  const leaderboard = rows.map((r) => ({
    userId: String(r._id),
    name: nameById.get(String(r._id)) ?? 'Fan',
    points: r.points,
  }));

  return { leaderboard };
}

export async function getUserPredictions(matchId, userId) {
  const match = await getMatchOrThrow(matchId);
  const docs = await Prediction.find({
    matchId,
    cycle: match.cycle,
    userId: new mongoose.Types.ObjectId(userId),
  })
    .sort({ innings: 1, over: 1 })
    .lean();

  return {
    predictions: docs.map((p) => ({
      id: String(p._id),
      matchId: p.matchId,
      cycle: p.cycle,
      innings: p.innings,
      over: p.over,
      bucket: p.bucket,
      points: p.points,
      createdAt: p.createdAt,
    })),
  };
}
