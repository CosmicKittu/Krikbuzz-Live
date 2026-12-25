import { canSeedMockAdmin } from '../../scripts/seed.js';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';

describe('server/config', () => {
  it('provides safe development defaults without LLM_API_KEY', () => {
    const cfg = loadConfig({});
    expect(cfg.port).toBe(4000);
    expect(cfg.ballIntervalMs).toBe(2500);
    expect(cfg.demoOvers).toBe(20);
    expect(cfg.llmApiKey).toBe('');
  });

  it('allows a slower local BALL_INTERVAL_MS, up to one minute', () => {
    expect(loadConfig({ BALL_INTERVAL_MS: '8000' }).ballIntervalMs).toBe(8000);
    expect(() => loadConfig({ BALL_INTERVAL_MS: '60001' })).toThrow(/BALL_INTERVAL_MS/);
  });

  it('rejects default JWT secret in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('allows the mock admin only on a local, non-production database', () => {
    const ok = (mongodbUri, nodeEnv = 'development') => canSeedMockAdmin({ mongodbUri, nodeEnv });
    expect(ok('mongodb://127.0.0.1:27017/krikbuzz')).toBe(true);
    expect(ok('mongodb://user:pass@localhost:27017/krikbuzz')).toBe(true);
    expect(ok('mongodb://127.0.0.1:27017/krikbuzz', 'production')).toBe(false);
    expect(ok('mongodb+srv://user:pass@cluster0.example.net/krikbuzz')).toBe(false);
    expect(ok('mongodb://localhost.example.net:27017/krikbuzz')).toBe(false);
    expect(ok('mongodb://127.0.0.1:27017,db.example.net:27017/krikbuzz')).toBe(false);
  });
});
