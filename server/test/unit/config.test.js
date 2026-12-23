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

  it('rejects BALL_INTERVAL_MS of 3000 or greater', () => {
    expect(() => loadConfig({ BALL_INTERVAL_MS: '3000' })).toThrow(/BALL_INTERVAL_MS/);
  });

  it('rejects default JWT secret in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });
});
