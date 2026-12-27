import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

async function remainingFor(hops, forwardedFor) {
  vi.resetModules();
  vi.stubEnv('TRUST_PROXY_HOPS', String(hops));
  const { createApp } = await import('../../src/app.js');
  const app = createApp();
  const remaining = [];
  for (const ip of forwardedFor) {
    // An invalid body stops at validation, after the rate limiter and before the database.
    const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({});
    remaining.push(Number(res.headers['ratelimit-remaining']));
  }
  return remaining;
}

describe('TRUST_PROXY_HOPS', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('ignores X-Forwarded-For by default', async () => {
    const [a, b] = await remainingFor(0, ['203.0.113.1', '203.0.113.2']);
    expect(b).toBe(a - 1);
  });

  it('gives each client its own limit behind one proxy', async () => {
    const [a, b] = await remainingFor(1, ['203.0.113.1', '203.0.113.2']);
    expect(b).toBe(a);
  });

  it('does not let a client spoof its address behind one proxy', async () => {
    const [a, b] = await remainingFor(1, ['1.1.1.1, 203.0.113.1', '2.2.2.2, 203.0.113.1']);
    expect(b).toBe(a - 1);
  });
});
