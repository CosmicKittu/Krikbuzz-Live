import { Router } from 'express';
import { z } from 'zod';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';
import { auth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { askRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  getBallsSince,
  getMatchSnapshot,
  listMatches,
} from '../services/matchService.js';
import {
  getLeaderboard,
  getUserPredictions,
  submitPrediction,
} from '../services/predictionService.js';
import { getRecentChat, postChatMessage } from '../services/chatService.js';
import { askMatch } from '../ai/ask.js';

const matchIdParams = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid matchId format'),
});

const sinceQuery = z.object({
  since: z
    .string()
    .optional()
    .transform((val) => (val === undefined || val === '' ? 0 : Number(val)))
    .refine((n) => Number.isSafeInteger(n) && n >= 0, {
      message: 'since must be a non-negative integer',
    }),
});

const predictionBody = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: z.enum(BUCKETS),
});

const chatBody = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(300, 'Message must be 300 characters or fewer'),
});

const askBody = z.object({
  question: z.string().trim().min(1, 'Question cannot be empty').max(300, 'Question must be 300 characters or fewer'),
});

export function createMatchesRouter({ bus, simulator }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const result = await listMatches();
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', validate({ params: matchIdParams }), async (req, res, next) => {
    try {
      const snapshot = await getMatchSnapshot(req.params.id);
      res.json({
        ...snapshot,
        simulating: simulator.isRunning(req.params.id),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/:id/balls',
    validate({ params: matchIdParams, query: sinceQuery }),
    async (req, res, next) => {
      try {
        const result = await getBallsSince(req.params.id, req.query.since);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/predictions',
    auth,
    validate({ params: matchIdParams, body: predictionBody }),
    async (req, res, next) => {
      try {
        const result = await submitPrediction({
          matchId: req.params.id,
          userId: req.user.id,
          innings: req.body.innings,
          over: req.body.over,
          bucket: req.body.bucket,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/predictions/me',
    auth,
    validate({ params: matchIdParams }),
    async (req, res, next) => {
      try {
        const result = await getUserPredictions(req.params.id, req.user.id);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/leaderboard',
    validate({ params: matchIdParams }),
    async (req, res, next) => {
      try {
        const result = await getLeaderboard(req.params.id);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/chat',
    validate({ params: matchIdParams }),
    async (req, res, next) => {
      try {
        const result = await getRecentChat(req.params.id);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/chat',
    auth,
    validate({ params: matchIdParams, body: chatBody }),
    async (req, res, next) => {
      try {
        const result = await postChatMessage({
          matchId: req.params.id,
          user: req.user,
          text: req.body.text,
          bus,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/ask',
    auth,
    askRateLimiter,
    validate({ params: matchIdParams, body: askBody }),
    async (req, res, next) => {
      try {
        const result = await askMatch({
          matchId: req.params.id,
          question: req.body.question,
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/simulate',
    auth,
    requireAdmin,
    validate({ params: matchIdParams }),
    async (req, res, next) => {
      try {
        const status = await simulator.start(req.params.id);
        res.status(200).json({
          matchId: req.params.id,
          running: status.running,
          started: status.started,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
