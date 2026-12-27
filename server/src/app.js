import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { createMatchesRouter } from './routes/matches.js';
import { createRealMatchesRouter } from './routes/realMatches.js';
import { createRealMatchesService } from './services/realMatchesService.js';
import { createBus } from './realtime/bus.js';
import { createSimulatorRunner } from './simulator/runner.js';
import { errorHandler } from './middleware/errorHandler.js';
import { AppError } from './errors.js';

export function createApp({ bus, simulator, realMatches = createRealMatchesService() } = {}) {
  const app = express();
  const resolvedBus = bus ?? createBus();
  const resolvedSimulator = simulator ?? createSimulatorRunner({ bus: resolvedBus });

  app.locals.bus = resolvedBus;
  app.locals.simulator = resolvedSimulator;

  // Rate limits key on req.ip. Too high a hop count lets clients spoof it via X-Forwarded-For.
  app.set('trust proxy', config.trustProxyHops);

  app.use(helmet());
  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: false,
    })
  );
  app.use(express.json({ limit: '10kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', createMatchesRouter({ bus: resolvedBus, simulator: resolvedSimulator }));
  app.use('/api/real-matches', createRealMatchesRouter({ realMatches }));

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
