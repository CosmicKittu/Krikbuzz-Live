import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import express from 'express';
import { app } from '../../src/app.js';
import { auth } from '../../src/middleware/auth.js';
import { requireAdmin } from '../../src/middleware/requireAdmin.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { seedDatabase } from '../../scripts/seed.js';
import { config } from '../../src/config.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db.js';

describe('Health, Auth, Roles, and Seed contracts', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('GET /api/health returns status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('POST /api/auth/signup creates a fan, ignores role field, and omits passwordHash', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'Fan@Example.com',
      password: 'password123',
      name: 'Cricket Fan',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toMatchObject({
      email: 'fan@example.com',
      name: 'Cricket Fan',
      role: 'fan',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('POST /api/auth/signup returns 409 on duplicate email and 400 on invalid input', async () => {
    await request(app).post('/api/auth/signup').send({
      email: 'dup@example.com',
      password: 'password123',
      name: 'First',
    });

    const dup = await request(app).post('/api/auth/signup').send({
      email: 'DUP@example.com',
      password: 'password123',
      name: 'Second',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_EXISTS');

    const shortPw = await request(app).post('/api/auth/signup').send({
      email: 'short@example.com',
      password: 'short',
      name: 'Short',
    });
    expect(shortPw.status).toBe(400);
    expect(shortPw.body.error.code).toBe('VALIDATION_ERROR');

    const injection = await request(app).post('/api/auth/login').send({
      email: { $gt: '' },
      password: 'password123',
    });
    expect(injection.status).toBe(400);
    expect(injection.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/auth/login authenticates and uses identical errors for unknown email and wrong password', async () => {
    await request(app).post('/api/auth/signup').send({
      email: 'user@example.com',
      password: 'password123',
      name: 'User One',
    });

    const ok = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'password123',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTypeOf('string');
    expect(ok.body.user).not.toHaveProperty('passwordHash');

    const wrongPw = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'wrongpassword',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'wrongpassword',
    });

    expect(wrongPw.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPw.body).toEqual(unknownEmail.body);
  });

  it('enforces auth (401) and requireAdmin (403 for fan, 200 for seeded admin)', async () => {
    const guarded = express();
    guarded.post('/admin-only', auth, requireAdmin, (req, res) => {
      res.json({ ok: true, role: req.user.role });
    });
    guarded.use(errorHandler);

    const noToken = await request(guarded).post('/admin-only');
    expect(noToken.status).toBe(401);

    const fanSignup = await request(app).post('/api/auth/signup').send({
      email: 'fan@example.com',
      password: 'password123',
      name: 'Fan',
    });

    const fanRes = await request(guarded)
      .post('/admin-only')
      .set('Authorization', `Bearer ${fanSignup.body.token}`);
    expect(fanRes.status).toBe(403);
    expect(fanRes.body.error.code).toBe('FORBIDDEN');

    await seedDatabase();
    // Re-running seed must be safe and idempotent
    const secondSeed = await seedDatabase();
    expect(secondSeed.admin.role).toBe('admin');
    expect(secondSeed.match.matchId).toBe('demo');

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: config.adminEmail,
      password: config.adminPassword,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const adminRes = await request(guarded)
      .post('/admin-only')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toEqual({ ok: true, role: 'admin' });
  });
});
