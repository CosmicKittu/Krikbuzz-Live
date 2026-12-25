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
});
