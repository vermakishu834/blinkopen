import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import RefreshToken from '../src/models/RefreshToken.js';
import { connectTestDb, clearTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

const creds = { name: 'Test User', email: 'test@example.com', password: 'Passw0rd!' };
const signup = (body = creds, ip = freshIp()) =>
  request(app).post('/api/auth/signup').set('X-Forwarded-For', ip).send(body);
const login = (body, ip = freshIp()) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send(body);
const cookiesOf = (res) => res.headers['set-cookie'] ?? [];

beforeAll(async () => {
  await connectTestDb();
  await User.init();
  await RefreshToken.init();
});
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('signup', () => {
  it('creates a user, hashes the password with bcrypt cost 12, sets cookies', async () => {
    const res = await signup();
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('test@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/eyJ/); // no JWT in the body
    const stored = await User.findOne({ email: creds.email }).select('+passwordHash');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$12\$/); // bcrypt, cost 12
    expect(stored.passwordHash).not.toContain(creds.password);
  });

  it('sets httpOnly + SameSite=Strict cookies', async () => {
    const res = await signup();
    const cookies = cookiesOf(res);
    expect(cookies).toHaveLength(2);
    for (const c of cookies) {
      expect(c).toMatch(/HttpOnly/i);
      expect(c).toMatch(/SameSite=Strict/i);
    }
    expect(cookies.find((c) => c.startsWith('refresh_token=')))
      .toMatch(/Path=\/api\/auth/);
  });

  it('rejects passwords shorter than 8 characters', async () => {
    const res = await signup({ ...creds, password: 'short1!' });
    expect(res.status).toBe(400);
  });

  it('rejects duplicate emails (case-insensitive)', async () => {
    await signup();
    const res = await signup({ ...creds, email: 'TEST@Example.com' });
    expect(res.status).toBe(409);
  });

  it('ignores a "role: admin" field (mass-assignment attack)', async () => {
    const res = await signup({ ...creds, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });
});

describe('login', () => {
  beforeEach(() => signup());

  it('logs in with correct credentials', async () => {
    const res = await login({ email: creds.email, password: creds.password });
    expect(res.status).toBe(200);
    expect(cookiesOf(res).some((c) => c.startsWith('access_token='))).toBe(true);
  });

  it('gives the IDENTICAL error for wrong email and wrong password', async () => {
    const wrongPw = await login({ email: creds.email, password: 'WrongPass1!' });
    const wrongEmail = await login({ email: 'nobody@example.com', password: 'WrongPass1!' });
    expect(wrongPw.status).toBe(401);
    expect(wrongEmail.status).toBe(401);
    expect(wrongPw.body).toEqual(wrongEmail.body);
    expect(cookiesOf(wrongPw)).toHaveLength(0);
  });

  it('blocks NoSQL injection in login', async () => {
    const payloads = [
      { email: { $gt: '' }, password: { $gt: '' } },
      { email: creds.email, password: { $ne: 'x' } },
      { email: { $regex: '.*' }, password: 'anything' },
    ];
    for (const p of payloads) {
      const res = await login(p);
      expect([400, 401]).toContain(res.status);
      expect(cookiesOf(res)).toHaveLength(0); // no session was created
    }
  });

  it('blocks brute force: the 6th attempt in 15 minutes gets 429', async () => {
    const ip = freshIp(); // same attacker IP every time
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await login({ email: creds.email, password: `Guess${i}xxx` }, ip)).status);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
    // Even the CORRECT password is refused while locked out.
    expect((await login({ email: creds.email, password: creds.password }, ip)).status).toBe(429);
    // A different IP is unaffected.
    expect((await login({ email: creds.email, password: creds.password })).status).toBe(200);
  });
});

describe('signup rate limit', () => {
  it('limits signups to 5 per IP per 15 minutes', async () => {
    const ip = freshIp();
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await signup({ ...creds, email: `u${i}@example.com` }, ip)).status);
    }
    expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
    expect(statuses[5]).toBe(429);
  });
});

describe('sessions: /me, refresh rotation, logout', () => {
  it('/me needs a login and returns the current user', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const agent = request.agent(app);
    await agent.post('/api/auth/signup').set('X-Forwarded-For', freshIp()).send(creds);
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(creds.email);
  });

  it('rejects forged / tampered access tokens', async () => {
    const forged = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjMifQ.';
    const res = await request(app).get('/api/auth/me').set('Cookie', `access_token=${forged}`);
    expect(res.status).toBe(401);
  });

  it('rotates refresh tokens; reusing an old one (after the grace window) revokes every session', async () => {
    const first = await signup();
    const oldRefresh = cookiesOf(first).find((c) => c.startsWith('refresh_token=')).split(';')[0];

    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', oldRefresh);
    expect(r1.status).toBe(200);
    const newRefresh = cookiesOf(r1).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    expect(newRefresh).not.toBe(oldRefresh);

    // Time passes (more than the 10 second race window)...
    await RefreshToken.updateMany({ rotatedAt: { $ne: null } }, { rotatedAt: new Date(Date.now() - 60_000) });

    // ...then an attacker replays the OLD token -> rejected AND the new token dies too (theft detected).
    expect((await request(app).post('/api/auth/refresh').set('Cookie', oldRefresh)).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', newRefresh)).status).toBe(401);
  });

  it('L-4: two tabs refreshing at once is a race, NOT theft (nobody is logged out)', async () => {
    const first = await signup();
    const refresh = cookiesOf(first).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    const [a, b] = await Promise.all([
      request(app).post('/api/auth/refresh').set('Cookie', refresh),
      request(app).post('/api/auth/refresh').set('Cookie', refresh),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const winners = [a, b].filter((r) => cookiesOf(r).length > 0);
    const losers = [a, b].filter((r) => cookiesOf(r).length === 0);
    expect(winners).toHaveLength(1); // one tab got fresh cookies...
    expect(losers).toHaveLength(1); // ...the other got "ok" but NO cookies (nothing for an attacker)
    // The fresh token keeps working: the session was not destroyed.
    const fresh = cookiesOf(winners[0]).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    expect((await request(app).post('/api/auth/refresh').set('Cookie', fresh)).status).toBe(200);
  });

  it('L-4: replaying a just-rotated token right away yields no cookies', async () => {
    const first = await signup();
    const old = cookiesOf(first).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    await request(app).post('/api/auth/refresh').set('Cookie', old);
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', old);
    expect(replay.status).toBe(200);
    expect(cookiesOf(replay)).toHaveLength(0);
  });

  it('L-4: a token revoked by LOGOUT never gets the grace treatment', async () => {
    const first = await signup();
    const refresh = cookiesOf(first).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    await request(app).post('/api/auth/logout').set('Cookie', refresh);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', refresh)).status).toBe(401);
  });

  it('logout invalidates the refresh token server-side', async () => {
    const res = await signup();
    const refresh = cookiesOf(res).find((c) => c.startsWith('refresh_token=')).split(';')[0];
    const out = await request(app).post('/api/auth/logout').set('Cookie', refresh);
    expect(out.status).toBe(200);
    // The stolen/copied cookie no longer works.
    expect((await request(app).post('/api/auth/refresh').set('Cookie', refresh)).status).toBe(401);
  });

  it('stores only a hash of the refresh token', async () => {
    const res = await signup();
    const raw = cookiesOf(res).find((c) => c.startsWith('refresh_token=')).split(';')[0].split('=')[1];
    const rec = await RefreshToken.findOne({});
    expect(rec.tokenHash).not.toBe(raw);
    expect(rec.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
