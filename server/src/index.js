import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config.js';
import { ensureIndexes } from './models/index.js';
import { createBus } from './realtime/bus.js';
import { attachHub } from './realtime/hub.js';
import { createSimulatorRunner } from './simulator/runner.js';
import { seedDatabase } from '../scripts/seed.js';
import { LIVE_SAMPLE_ID, seedSampleMatches } from '../scripts/sampleMatches.js';

async function start() {
  await mongoose.connect(config.mongodbUri);
  await ensureIndexes();
  await seedDatabase();
  await seedSampleMatches();

  const bus = createBus();
  let hub = null;
  const simulator = createSimulatorRunner({
    bus,
    getClientCount: (matchId) => hub?.getClientCount(matchId) ?? 0,
  });

  const app = createApp({ bus, simulator });
  const server = http.createServer(app);
  hub = attachHub(server, { bus });

  await simulator.start('demo');
  await simulator.start(LIVE_SAMPLE_ID);

  server.listen(config.port, () => {
    console.log(`Krikbuzz Live API listening on http://localhost:${config.port}`);
  });

  async function shutdown(signal) {
    console.log(`Received ${signal}, shutting down...`);
    simulator.stopAll();
    hub.close();
    await bus.close();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
