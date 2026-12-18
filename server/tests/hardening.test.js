import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

describe('L-2: API responses are never cached', () => {
  it.each([
    ['200 public', '/api/health'],
    ['200 catalog', '/api/categories'],
    ['401 private', '/api/orders'],
    ['404 unknown', '/api/nope'],
    ['400 bad input', '/api/products/not-an-id'],
  ])('%s -> Cache-Control: no-store', async (_label, url) => {
    const res = await request(app).get(url).set('X-Forwarded-For', freshIp());
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('also on rate-limited (429) responses', async () => {
    const ip = freshIp();
    let last;
    for (let i = 0; i < 6; i++) last = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({}); // invalid body: rejected before any DB call, but still counted
    expect(last.status).toBe(429);
    expect(last.headers['cache-control']).toBe('no-store');
  });
});

describe('L-3: passwords are limited by BYTES (bcrypt ignores everything after 72)', () => {
  beforeAll(async () => { await connectTestDb(); await seed(); });
  afterAll(disconnectTestDb);
  const signup = (password, n) => request(app).post('/api/auth/signup').set('X-Forwarded-For', freshIp())
    .send({ name: 'Tester', email: `bytes${n}@example.com`, password });

  it('accepts exactly 72 bytes', async () => {
    expect((await signup('a'.repeat(72), 1)).status).toBe(201);
    expect((await signup('😀'.repeat(18), 2)).status).toBe(201); // 18 x 4 bytes = 72
  });
  it('rejects 73 bytes, and long emoji/accented passwords that LOOK short (72 characters)', async () => {
    const r1 = await signup('a'.repeat(73), 3);
    expect(r1.status).toBe(400);
    expect(r1.body.details[0].message).toMatch(/72 bytes/);
    expect((await signup('😀'.repeat(19), 4)).status).toBe(400); // 19 chars but 76 bytes
    expect((await signup('é'.repeat(37), 5)).status).toBe(400); // 37 chars but 74 bytes
  });
  it('still enforces the 8-character minimum', async () => {
    expect((await signup('short1!', 6)).status).toBe(400);
  });
  it('login also refuses over-long passwords (no silent truncation, no bcrypt DoS)', async () => {
    const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', freshIp())
      .send({ email: 'user@blinkopen.test', password: 'x'.repeat(5000) });
    expect(res.status).toBe(400);
  });
});
