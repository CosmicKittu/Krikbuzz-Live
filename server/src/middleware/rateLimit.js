import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export function createRateLimiter({ windowMs, max, code = 'RATE_LIMITED', message = 'Too many requests' }) {
  return rateLimit({
    windowMs,
    max: config.nodeEnv === 'test' ? Math.max(max, 1000) : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code, message },
      });
    },
  });
}

export const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts, please try again shortly',
});

export const askRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: 'Too many questions, please try again shortly',
});
