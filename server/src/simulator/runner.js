import { getOpenPredictionWindows, rebuildMatchState } from '@krikbuzz/shared/scoring.js';
import { config } from '../config.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { generateCommentary } from '../ai/commentary.js';
import { generateInningsSummary } from '../ai/summary.js';
import { getMatchOrThrow, pruneOldCycles, serializeBall } from '../services/matchService.js';
import { getLeaderboard, scoreOverPredictions } from '../services/predictionService.js';
import { AppError } from '../errors.js';
import { validateDelivery } from '../services/scoringService.js';
import { buildBall, createSeededRng, generateNextBall } from './engine.js';

const DUPLICATE_KEY = 11000;

/**
 * Match simulator timer and persistence runner.
 * Enforces one simulator per match, rebuilds state from MongoDB on start,
 * persists every ball before broadcasting, and runs commentary/scoring/summaries off the hot path.
 */
export function createSimulatorRunner({
  bus,
  getClientCount = () => 0,
  intervalMs = config.ballIntervalMs,
  seed = Date.now(),
} = {}) {
  /** @type {Map<string, { running: boolean, timer: ReturnType<typeof setTimeout> | null, state: object, allPlayers: string[], rng: () => number, inTick: boolean }>} */
  const runners = new Map();

  async function runAsyncSideEffects({ matchId, savedBall, nextState, events, allPlayers }) {
    // 1. Commentary (never awaited on ball path; uses LLM only while fans are connected)
    Promise.resolve()
      .then(async () => {
        const hasConnectedFans = getClientCount(matchId) > 0;
        const text = await generateCommentary(savedBall, { hasConnectedFans, allPlayers });
        await Ball.updateOne({ matchId, seq: savedBall.seq }, { $set: { commentary: text } });
        bus?.publish(matchId, {
          type: 'commentary',
          ballSeq: savedBall.seq,
          text,
        });
      })
      .catch((err) => {
        if (config.nodeEnv !== 'test') {
          console.error('[simulator] commentary failed:', err);
        }
      });

    // 2. Prediction window announcement when an over starts
    if (events.overStarted) {
      const windows = getOpenPredictionWindows(nextState);
      if (windows.length > 0) {
        bus?.publish(matchId, {
          type: 'prediction_window',
          innings: windows[0].innings,
          over: windows[0].over,
        });
      }
    }

    // 3. Prediction scoring + leaderboard broadcast on over end or innings end
    if (events.overEnded) {
      Promise.resolve()
        .then(async () => {
          await scoreOverPredictions({
            matchId,
            cycle: savedBall.cycle,
            innings: savedBall.innings,
            over: savedBall.over,
          });
          const { leaderboard } = await getLeaderboard(matchId);
          bus?.publish(matchId, { type: 'leaderboard', leaderboard });
        })
        .catch((err) => {
          if (config.nodeEnv !== 'test') {
            console.error('[simulator] scoring failed:', err);
          }
        });
    }

    // 4. Innings summary on innings completion
    if (events.inningsEnded) {
      const completedInnings = nextState.innings[savedBall.innings];
      if (completedInnings) {
        Promise.resolve()
          .then(async () => {
            const summary = await generateInningsSummary({
              innings: savedBall.innings,
              inningsState: completedInnings,
            });
            bus?.publish(matchId, {
              type: 'innings_summary',
              ...summary,
            });
          })
          .catch((err) => {
            if (config.nodeEnv !== 'test') {
              console.error('[simulator] summary failed:', err);
            }
          });
      }
    }

    // 5. Retention pruning on cycle rollover (keep latest 10 completed cycles; never prune current)
    if (events.cycleRolledOver) {
      pruneOldCycles(matchId, savedBall.cycle).catch((err) => {
        if (config.nodeEnv !== 'test') {
          console.error('[simulator] pruning failed:', err);
        }
      });
    }
  }

  async function initState(matchId) {
    const match = await getMatchOrThrow(matchId);
    const balls = await Ball.find({ matchId, cycle: match.cycle }).sort({ seq: 1 }).lean();
    const state = rebuildMatchState(match, balls);
    const latestBall = await Ball.findOne({ matchId }).sort({ seq: -1 }).select({ seq: 1 }).lean();
    const lastSeq = Math.max(match.lastSeq ?? 0, latestBall?.seq ?? 0);
    state.lastSeq = lastSeq;

    const allPlayers = (match.teams ?? []).flatMap((t) => t.players ?? []);
    return { state, allPlayers };
  }

  async function executeTick(
    matchId,
    entry,
    makeStep = (e) => generateNextBall(e.state, e.rng),
    { completes = false } = {}
  ) {
    if (entry.inTick) return null;
    entry.inTick = true;
    try {
      const { ball, nextState, events } = makeStep(entry);

      // Step 3: Save ball to MongoDB BEFORE broadcasting
      const savedDoc = await Ball.create(ball);
      await Match.updateOne(
        { matchId },
        {
          $set: {
            lastSeq: ball.seq,
            cycle: ball.cycle,
            // Simulated matches loop straight into the next cycle, so they stay live.
            status: completes && events.matchEnded ? 'completed' : 'live',
          },
        }
      );

      entry.state = nextState;
      const savedBall = serializeBall(savedDoc);

      // Step 4: Broadcast immediately
      bus?.publish(matchId, { type: 'ball', ...savedBall });

      // Step 5: Start commentary, scoring, summaries, pruning without awaiting
      runAsyncSideEffects({
        matchId,
        savedBall,
        nextState,
        events,
        allPlayers: entry.allPlayers,
      });

      return savedBall;
    } finally {
      entry.inTick = false;
    }
  }

  function scheduleNext(matchId, entry) {
    if (!entry.running) return;
    entry.timer = setTimeout(async () => {
      if (!entry.running) return;
      try {
        await executeTick(matchId, entry);
      } catch (err) {
        if (config.nodeEnv !== 'test') {
          console.error(`[simulator] tick error for ${matchId}:`, err);
        }
        if (err?.code === DUPLICATE_KEY) {
          // Another writer stored this seq first: continue from what is in the database.
          Object.assign(entry, await initState(matchId).catch(() => ({})));
        }
      } finally {
        scheduleNext(matchId, entry);
      }
    }, intervalMs);
    entry.timer.unref?.();
  }

  return {
    isRunning(matchId) {
      return Boolean(runners.get(matchId)?.running);
    },

    async start(matchId) {
      await getMatchOrThrow(matchId);
      const existing = runners.get(matchId);
      if (existing?.running) {
        return { started: false, running: true };
      }

      const { state, allPlayers } = await initState(matchId);
      const entry = {
        running: true,
        timer: null,
        state,
        allPlayers,
        rng: createSeededRng(seed),
        inTick: false,
      };
      runners.set(matchId, entry);
      scheduleNext(matchId, entry);
      return { started: true, running: true };
    },

    /**
     * Trigger a single persisted + broadcast ball tick immediately (useful in tests and smoke scripts).
     */
    async tickOnce(matchId) {
      let entry = runners.get(matchId);
      if (!entry) {
        const { state, allPlayers } = await initState(matchId);
        entry = {
          running: false,
          timer: null,
          state,
          allPlayers,
          rng: createSeededRng(seed),
          inTick: false,
        };
        runners.set(matchId, entry);
      }
      return executeTick(matchId, entry);
    },

    /** Record one ball entered by a human scorer, through the same path as simulated balls. */
    async recordBall(matchId, delivery) {
      let entry = runners.get(matchId);
      if (entry?.running) {
        throw new AppError(409, 'SIMULATOR_RUNNING', 'Stop auto-play before scoring by hand');
      }
      if (!entry) {
        const { state, allPlayers } = await initState(matchId);
        // Another request may have loaded it meanwhile; both must share one entry.
        entry = runners.get(matchId) ?? {
          running: false,
          timer: null,
          state,
          allPlayers,
          rng: createSeededRng(seed),
          inTick: false,
        };
        if (entry.running) {
          throw new AppError(409, 'SIMULATOR_RUNNING', 'Stop auto-play before scoring by hand');
        }
        runners.set(matchId, entry);
      }

      const step = validateDelivery(entry.state, delivery);
      try {
        const ball = await executeTick(matchId, entry, (e) => buildBall(e.state, step), {
          completes: true,
        });
        if (!ball) {
          throw new AppError(409, 'BALL_IN_PROGRESS', 'The previous ball is still being saved');
        }
        return { ball, completed: entry.state.completed, result: entry.state.result };
      } catch (err) {
        if (err?.code === DUPLICATE_KEY) {
          runners.delete(matchId);
          throw new AppError(409, 'SCORE_CHANGED', 'The score changed; check it and try again');
        }
        throw err;
      }
    },

    stop(matchId) {
      const entry = runners.get(matchId);
      if (!entry) return;
      entry.running = false;
      if (entry.timer) clearTimeout(entry.timer);
      runners.delete(matchId);
    },

    stopAll() {
      for (const matchId of [...runners.keys()]) {
        this.stop(matchId);
      }
    },
  };
}
