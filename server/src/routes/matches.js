import { Router } from 'express';
import { z } from 'zod';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';
import { auth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { askRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { EXTRAS_TYPES, WICKET_KINDS } from '../models/Ball.js';
import {
  createMatch,
  getBallsSince,
  getMatchOrThrow,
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

const ballParams = matchIdParams.extend({ seq: z.coerce.number().int().min(1) });

const teamBody = z.object({
  name: z.string().trim().min(1).max(60),
  shortName: z.string().trim().min(2).max(4).transform((s) => s.toUpperCase()),
  players: z
    .array(z.string().trim().min(1).max(40))
    .length(11, 'A team needs exactly 11 players')
    .refine((p) => new Set(p.map((n) => n.toLowerCase())).size === p.length, 'Player names must be unique'),
});

const matchBody = z.object({
  teams: z
    .array(teamBody)
    .length(2)
    .refine((t) => t[0].name.toLowerCase() !== t[1].name.toLowerCase(), 'Teams must be different')
    .refine(
      (t) => {
        const first = new Set(t[0].players.map((n) => n.toLowerCase()));
        return !t[1].players.some((n) => first.has(n.toLowerCase()));
      },
      'A player cannot be in both teams'
    ),
  oversPerInnings: z.number().int().min(1).max(50),
});

const ballBody = z.object({
  bowler: z.string().trim().min(1).max(100),
  type: z.enum(EXTRAS_TYPES).default('none'),
  runs: z.number().int().min(0).max(6),
  wicket: z
    .object({
      kind: z.enum(WICKET_KINDS),
      out: z.enum(['striker', 'nonStriker']).default('striker'),
      fielder: z.string().trim().min(1).max(100).nullish(),
    })
    .nullish()
    .transform((w) => w ?? null),
});

export function createMatchesRouter({ bus, simulator }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { matches } = await listMatches();
      res.json({
        matches: matches.map((m) => ({ ...m, simulating: simulator.isRunning(m.matchId) })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', auth, requireAdmin, validate({ body: matchBody }), async (req, res, next) => {
    try {
      res.status(201).json(await createMatch(req.body));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/balls',
    auth,
    requireAdmin,
    validate({ params: matchIdParams, body: ballBody }),
    async (req, res, next) => {
      try {
        res.status(201).json(await simulator.recordBall(req.params.id, req.body));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id/balls/:seq',
    auth,
    requireAdmin,
    validate({ params: ballParams }),
    async (req, res, next) => {
      try {
        res.json(await simulator.undoLastBall(req.params.id, req.params.seq));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id/simulate',
    auth,
    requireAdmin,
    validate({ params: matchIdParams }),
    async (req, res, next) => {
      try {
        await getMatchOrThrow(req.params.id);
        simulator.stop(req.params.id);
        res.json({ matchId: req.params.id, running: false });
      } catch (err) {
        next(err);
      }
    }
  );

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
