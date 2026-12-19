import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { makeLimiter } from '../src/middleware/rateLimiters.js';
import { MongoRateStore } from '../src/middleware/mongoRateStore.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';

// Each call = a separate "copy" of the app, as on serverless hosting.
const copy = (extra = {}) => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(makeLimiter({ name: 'testLimiter', limit: 5, message: 'slow down', shared: true, ...extra }));
  app.get('/ok', (_q, r) => r.json({}));
  app.get('/bad', (_q, r) => r.status(401).json({}));
  return app;
};
const hit = (app, ip = '203.0.113.5', path = '/ok') => request(app).get(path).set('X-Forwarded-For', ip);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(() => mongoose.connection.collection('ratelimits').deleteMany({}));

describe('rate limits shared through MongoDB', () => {
  it('two copies of the app share ONE limit of 5', async () => {
    const [a, b] = [copy(), copy()];
    for (let i = 0; i < 5; i++) expect((await hit(i % 2 ? a : b)).status).toBe(200);
    expect((await hit(a)).status).toBe(429);
    expect((await hit(b)).status).toBe(429);
    expect((await hit(a, '203.0.113.99')).status).toBe(200); // another visitor is fine
  });
  it('20 requests at the same instant still let only 5 through', async () => {
    const [a, b] = [copy().listen(0), copy().listen(0)];
    const codes = (await Promise.all(Array.from({ length: 20 }, (_, i) => hit(i % 2 ? a : b)))).map((r) => r.status);
    a.close(); b.close();
    expect(codes.filter((c) => c === 200)).toHaveLength(5);
  });
  it('starts again when the window is over', async () => {
    const s = new MongoRateStore('w');
    s.init({ windowMs: 50 });
    await s.increment('k');
    expect((await s.increment('k')).totalHits).toBe(2);
    await new Promise((r) => setTimeout(r, 80));
    expect((await s.increment('k')).totalHits).toBe(1);
  });
  it('skipSuccessfulRequests counts only failures', async () => {
    const app = copy({ skipSuccessfulRequests: true });
    for (let i = 0; i < 8; i++) { expect((await hit(app)).status).toBe(200); await new Promise((r) => setTimeout(r, 20)); }
    for (let i = 0; i < 5; i++) await hit(app, undefined, '/bad');
    expect((await hit(app, undefined, '/bad')).status).toBe(429);
  });
  it('stores no IP addresses in readable form', async () => {
    await hit(copy());
    const docs = await mongoose.connection.collection('ratelimits').find().toArray();
    expect(docs).toHaveLength(1);
    expect(JSON.stringify(docs)).not.toContain('203.0.113');
  });
});
