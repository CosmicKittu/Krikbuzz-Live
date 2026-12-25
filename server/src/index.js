import http from 'node:http';
import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { ensureIndexes } from './models/index.js';
import { attachHub } from './realtime/hub.js';

async function start() {
  await mongoose.connect(config.mongodbUri);
  await ensureIndexes();

  const server = http.createServer(app);
  const hub = attachHub(server);

  server.listen(config.port, () => {
    console.log(`Krikbuzz Live API listening on http://localhost:${config.port}`);
  });

  async function shutdown(signal) {
    console.log(`Received ${signal}, shutting down...`);
    hub.close();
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
