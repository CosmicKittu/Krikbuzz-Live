import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import {
  Ball,
  ChatMessage,
  Match,
  Prediction,
  User,
  ensureIndexes,
} from '../../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

function makeValidBall(overrides = {}) {
  return {
    matchId: 'demo',
    seq: 1,
    cycle: 1,
    innings: 1,
    over: 1,
    ballInOver: 1,
    legal: true,
    striker: 'R. Sharma',
    nonStriker: 'I. Kishan',
    bowler: 'B. Kumar',
    runsBat: 4,
    extras: { type: 'none', runs: 0 },
    wicket: null,
    score: {
      runs: 4,
      wickets: 0,
      legalBalls: 1,
      overs: '0.1',
      runRate: '24.00',
      target: null,
    },
    commentary: 'Crisp drive through covers for four.',
    ...overrides,
  };
}

function makeValidMatch(overrides = {}) {
  return {
    matchId: 'demo',
    title: 'Mumbai Mavericks vs Bengaluru Blasters',
    teams: [
      { name: 'Mumbai Mavericks', shortName: 'MUM', players: ['R. Sharma', 'I. Kishan'] },
      { name: 'Bengaluru Blasters', shortName: 'BLR', players: ['V. Kohli', 'P. Salt'] },
    ],
    status: 'live',
    oversPerInnings: 20,
    cycle: 1,
    lastSeq: 0,
    ...overrides,
  };
}

function collectPlanStages(node, stages = []) {
  if (!node || typeof node !== 'object') return stages;
  if (node.stage) stages.push(node.stage);
  if (node.inputStage) collectPlanStages(node.inputStage, stages);
  if (Array.isArray(node.inputStages)) {
    for (const child of node.inputStages) collectPlanStages(child, stages);
  }
  if (node.queryPlanner?.winningPlan) {
    collectPlanStages(node.queryPlanner.winningPlan, stages);
  }
  if (Array.isArray(node.stages)) {
    for (const stage of node.stages) {
      if (stage.$cursor) collectPlanStages(stage.$cursor, stages);
    }
  }
  return stages;
}

describe('MongoDB Mongoose schemas and indexes', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('Index inventory', () => {
    it('builds the exact expected indexes with no redundant single-field indexes', async () => {
      await ensureIndexes();

      const [userIdx, matchIdx, ballIdx, predIdx, chatIdx] = await Promise.all([
        User.collection.indexes(),
        Match.collection.indexes(),
        Ball.collection.indexes(),
        Prediction.collection.indexes(),
        ChatMessage.collection.indexes(),
      ]);

      const summarize = (indexes) =>
        indexes
          .filter((idx) => idx.name !== '_id_')
          .map((idx) => ({ key: idx.key, unique: Boolean(idx.unique) }));

      expect(summarize(userIdx)).toEqual([{ key: { email: 1 }, unique: true }]);

      expect(summarize(matchIdx)).toEqual(
        expect.arrayContaining([
          { key: { matchId: 1 }, unique: true },
          { key: { status: 1, updatedAt: -1 }, unique: false },
        ])
      );
      expect(summarize(matchIdx)).toHaveLength(2);

      expect(summarize(ballIdx)).toEqual(
        expect.arrayContaining([
          { key: { matchId: 1, seq: 1 }, unique: true },
          { key: { matchId: 1, cycle: 1, seq: 1 }, unique: false },
          { key: { matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 }, unique: false },
        ])
      );
      expect(summarize(ballIdx)).toHaveLength(3);

      expect(summarize(predIdx)).toEqual(
        expect.arrayContaining([
          { key: { matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }, unique: true },
          { key: { matchId: 1, cycle: 1, userId: 1, points: 1 }, unique: false },
        ])
      );
      expect(summarize(predIdx)).toHaveLength(2);

      expect(summarize(chatIdx)).toEqual([{ key: { matchId: 1, createdAt: -1 }, unique: false }]);
    });
  });

  describe('User schema', () => {
    it('normalizes email, defaults role to fan, enforces unique email, and strips passwordHash from JSON', async () => {
      const user = await User.create({
        email: '  Fan@Example.COM ',
        passwordHash: 'hashed-secret',
        name: '  Asha  ',
      });

      expect(user.email).toBe('fan@example.com');
      expect(user.name).toBe('Asha');
      expect(user.role).toBe('fan');
      expect(user.passwordHash).toBe('hashed-secret');

      const json = user.toJSON();
      expect(json).not.toHaveProperty('passwordHash');
      expect(json).not.toHaveProperty('__v');

      await expect(
        User.create({
          email: 'fan@example.com',
          passwordHash: 'other-hash',
          name: 'Dup',
        })
      ).rejects.toMatchObject({ code: 11000 });
    });

    it('rejects invalid roles', async () => {
      await expect(
        User.create({
          email: 'mod@example.com',
          passwordHash: 'hashed-secret',
          name: 'Mod',
          role: 'moderator',
        })
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe('Match schema', () => {
    it('enforces unique matchId, 2 teams, and positive integer cycle/overs', async () => {
      const match = await Match.create(makeValidMatch());
      expect(match.matchId).toBe('demo');
      expect(match.cycle).toBe(1);
      expect(match.lastSeq).toBe(0);

      await expect(Match.create(makeValidMatch())).rejects.toMatchObject({ code: 11000 });

      await expect(
        Match.create(
          makeValidMatch({
            matchId: 'one-team',
            teams: [{ name: 'Only One', shortName: 'ONE', players: ['A', 'B'] }],
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);

      await expect(
        Match.create(
          makeValidMatch({
            matchId: 'dup-players',
            teams: [
              { name: 'Team A', shortName: 'TMA', players: ['A', 'A'] },
              { name: 'Team B', shortName: 'TMB', players: ['C', 'D'] },
            ],
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);

      await expect(
        Match.create(makeValidMatch({ matchId: 'bad-overs', oversPerInnings: 2.5 }))
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe('Ball schema', () => {
    it('enforces unique { matchId, seq } and allows same seq across different matches', async () => {
      await Ball.create(makeValidBall({ matchId: 'demo', seq: 1 }));
      await Ball.create(makeValidBall({ matchId: 'other', seq: 1 }));

      await expect(Ball.create(makeValidBall({ matchId: 'demo', seq: 1 }))).rejects.toMatchObject({
        code: 11000,
      });
    });

    it('validates extras/legal invariants and wicket/score fields', async () => {
      // Valid wide (illegal, >=1 extra run)
      const wide = await Ball.create(
        makeValidBall({
          seq: 1,
          legal: false,
          runsBat: 0,
          extras: { type: 'wide', runs: 1 },
        })
      );
      expect(wide.legal).toBe(false);

      // Valid no-ball with bat runs
      const noball = await Ball.create(
        makeValidBall({
          seq: 2,
          legal: false,
          runsBat: 4,
          extras: { type: 'noball', runs: 1 },
        })
      );
      expect(noball.runsBat).toBe(4);

      // Valid wicket
      const wicketBall = await Ball.create(
        makeValidBall({
          seq: 3,
          runsBat: 0,
          wicket: { kind: 'caught', playerOut: 'R. Sharma', fielder: 'V. Kohli' },
          score: { runs: 10, wickets: 1, legalBalls: 1, overs: '0.1', runRate: '60.00' },
        })
      );
      expect(wicketBall.wicket.kind).toBe('caught');

      // Invalid: wide marked legal
      await expect(
        Ball.create(
          makeValidBall({
            seq: 4,
            legal: true,
            extras: { type: 'wide', runs: 1 },
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);

      // Invalid: none extra with non-zero extra runs
      await expect(
        Ball.create(
          makeValidBall({
            seq: 5,
            legal: true,
            extras: { type: 'none', runs: 2 },
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);

      // Invalid: wickets > 10 in score snapshot
      await expect(
        Ball.create(
          makeValidBall({
            seq: 6,
            score: { runs: 50, wickets: 11 },
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);

      // Invalid: unknown wicket kind
      await expect(
        Ball.create(
          makeValidBall({
            seq: 7,
            wicket: { kind: 'timedout', playerOut: 'R. Sharma' },
          })
        )
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe('Prediction schema', () => {
    it('enforces one prediction per fan per over per cycle even under concurrent writes', async () => {
      const userId = new mongoose.Types.ObjectId();
      const payload = {
        matchId: 'demo',
        cycle: 1,
        innings: 1,
        over: 2,
        userId,
        bucket: '6-10',
      };

      const results = await Promise.allSettled([
        Prediction.create(payload),
        Prediction.create(payload),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason.code).toBe(11000);

      // Same user can predict the same innings/over in a new cycle
      const nextCycle = await Prediction.create({ ...payload, cycle: 2 });
      expect(nextCycle.cycle).toBe(2);
      expect(nextCycle.points).toBeNull();
    });

    it('validates bucket, points, and immutable createdAt', async () => {
      const userId = new mongoose.Types.ObjectId();

      await expect(
        Prediction.create({
          matchId: 'demo',
          cycle: 1,
          innings: 1,
          over: 2,
          userId,
          bucket: '12+',
        })
      ).rejects.toThrow(mongoose.Error.ValidationError);

      await expect(
        Prediction.create({
          matchId: 'demo',
          cycle: 1,
          innings: 1,
          over: 2,
          userId,
          bucket: '0-5',
          points: 7,
        })
      ).rejects.toThrow(mongoose.Error.ValidationError);

      const originalDate = new Date('2026-01-01T00:00:00.000Z');
      const pred = await Prediction.create({
        matchId: 'demo',
        cycle: 1,
        innings: 1,
        over: 3,
        userId,
        bucket: '11+',
        createdAt: originalDate,
      });

      pred.points = 10;
      pred.createdAt = new Date('2026-01-02T00:00:00.000Z');
      await pred.save();

      const reloaded = await Prediction.findById(pred._id);
      expect(reloaded.points).toBe(10);
      expect(reloaded.createdAt.toISOString()).toBe(originalDate.toISOString());
    });
  });

  describe('ChatMessage schema', () => {
    it('trims text and enforces 1..300 char length', async () => {
      const userId = new mongoose.Types.ObjectId();
      const msg = await ChatMessage.create({
        matchId: 'demo',
        userId,
        name: '  Asha  ',
        text: '  What a six!  ',
      });
      expect(msg.name).toBe('Asha');
      expect(msg.text).toBe('What a six!');

      await expect(
        ChatMessage.create({ matchId: 'demo', userId, name: 'Asha', text: '   ' })
      ).rejects.toThrow(mongoose.Error.ValidationError);

      await expect(
        ChatMessage.create({ matchId: 'demo', userId, name: 'Asha', text: 'a'.repeat(301) })
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe('Query plan index coverage', () => {
    it('uses indexes (no COLLSCAN) for all hot query paths', async () => {
      const userId = new mongoose.Types.ObjectId();
      await Ball.create(makeValidBall({ seq: 1, cycle: 1, innings: 1, over: 1 }));
      await Ball.create(makeValidBall({ seq: 2, cycle: 1, innings: 1, over: 1, ballInOver: 2 }));
      await Prediction.create({
        matchId: 'demo',
        cycle: 1,
        innings: 1,
        over: 2,
        userId,
        bucket: '6-10',
        points: 10,
      });
      await ChatMessage.create({
        matchId: 'demo',
        userId,
        name: 'Asha',
        text: 'Go Mumbai!',
      });

      const replayPlan = await Ball.find({ matchId: 'demo', seq: { $gt: 0 } })
        .sort({ seq: 1 })
        .explain('executionStats');
      expect(collectPlanStages(replayPlan)).toContain('IXSCAN');
      expect(collectPlanStages(replayPlan)).not.toContain('COLLSCAN');

      const cyclePlan = await Ball.find({ matchId: 'demo', cycle: 1 })
        .sort({ seq: 1 })
        .explain('executionStats');
      expect(collectPlanStages(cyclePlan)).toContain('IXSCAN');
      expect(collectPlanStages(cyclePlan)).not.toContain('COLLSCAN');

      const overLockPlan = await Ball.find({ matchId: 'demo', cycle: 1, innings: 1, over: 1 })
        .sort({ seq: 1 })
        .explain('executionStats');
      expect(collectPlanStages(overLockPlan)).toContain('IXSCAN');
      expect(collectPlanStages(overLockPlan)).not.toContain('COLLSCAN');

      const leaderboardPlan = await Prediction.aggregate([
        { $match: { matchId: 'demo', cycle: 1, points: { $ne: null } } },
        { $group: { _id: '$userId', points: { $sum: '$points' } } },
        { $sort: { points: -1 } },
      ]).explain('executionStats');
      expect(collectPlanStages(leaderboardPlan)).toContain('IXSCAN');
      expect(collectPlanStages(leaderboardPlan)).not.toContain('COLLSCAN');

      const chatPlan = await ChatMessage.find({ matchId: 'demo' })
        .sort({ createdAt: -1 })
        .limit(50)
        .explain('executionStats');
      expect(collectPlanStages(chatPlan)).toContain('IXSCAN');
      expect(collectPlanStages(chatPlan)).not.toContain('COLLSCAN');
    });
  });
});
