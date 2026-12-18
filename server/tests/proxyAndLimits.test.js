import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { seed } from '../src/seed/seed.js';
import { loadEnv, goodEnv } from './helpers/runEnv.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

describe('H-1: which IP does the server think the user has?', () => {
  // Simulates: user (9.9.9.9) -> Vercel (1.1.1.1) -> Render. Render appends Vercel's IP.
  const header = '9.9.9.9, 1.1.1.1';
  const ipSeenWith = async (hops) => {
    const a = express();
    a.set('trust proxy', hops);
    a.get('/ip', (req, res) => res.json({ ip: req.ip }));
    return (await request(a).get('/ip').set('X-Forwarded-For', header)).body.ip;
  };

  it('with 1 hop the server sees VERCEL, so all users would share one rate-limit bucket (the bug)', async () => {
    expect(await ipSeenWith(1)).toBe('1.1.1.1');
  });
  it('with 2 hops (Vercel -> Render) it sees the REAL user', async () => {
    expect(await ipSeenWith(2)).toBe('9.9.9.9');
  });
  it('the real app takes the hop count from TRUST_PROXY (default 1)', () => {
    expect(app.get('trust proxy')).toBe(1);
    expect(loadEnv(goodEnv({ TRUST_PROXY: '2' })).json.env.TRUST_PROXY).toBe(2);
    expect(loadEnv(goodEnv({ TRUST_PROXY: 'lots' })).code).toBe(1);
    expect(loadEnv(goodEnv({ TRUST_PROXY: '99' })).code).toBe(1);
  });
});

describe('H-1: failed logins are also limited per EMAIL (spread-out brute force)', () => {
  beforeAll(async () => { await connectTestDb(); await seed(); });
  afterAll(disconnectTestDb);

  const login = (email, password, ip = freshIp()) =>
    request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });

  it('10 failures from 10 DIFFERENT IPs lock that email, but not other emails', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await login('user@blinkopen.test', `bad-guess-${i}`)).status).toBe(401);
    }
    const blocked = await login('user@blinkopen.test', 'bad-guess-11'); // a brand-new IP
    expect(blocked.status).toBe(429);
    // The attacker's IP is not the problem: another account from a fresh IP still works.
    expect((await login('admin@blinkopen.test', 'Admin@1234')).status).toBe(200);
  });

  it('successful logins never use up the per-email allowance', async () => {
    await User.updateOne({ email: 'admin@blinkopen.test' }, { name: 'Demo Admin' });
    for (let i = 0; i < 12; i++) {
      expect((await login('admin@blinkopen.test', 'Admin@1234')).status).toBe(200);
    }
  });
});
