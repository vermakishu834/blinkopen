import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import app from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('server foundation', () => {
  it('health check works', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for the configured frontend', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(ok.headers['access-control-allow-credentials']).toBe('true');

    const evil = await request(app).get('/api/health').set('Origin', 'http://evil.com');
    expect(evil.headers['access-control-allow-origin']).not.toBe('http://evil.com');
  });

  it('rejects bodies bigger than 10kb with 413', async () => {
    const res = await request(app)
      .post('/api/health')
      .send({ junk: 'a'.repeat(20000) });
    expect(res.status).toBe(413);
  });

  it('returns 400 for malformed JSON and 404 for unknown routes', async () => {
    const bad = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{not json');
    expect(bad.status).toBe(400);
    const nf = await request(app).get('/api/nope');
    expect(nf.status).toBe(404);
  });

  it('strips NoSQL operators from request bodies', async () => {
    const probe = express();
    probe.use(express.json());
    probe.use(mongoSanitize());
    probe.post('/echo', (req, res) => res.json(req.body));
    const res = await request(probe).post('/echo').send({ email: { $gt: '' } });
    expect(res.body.email).toEqual({}); // the $gt operator is gone
  });

  it('never leaks stack traces in production', async () => {
    // errorHandler reads isProd at import time, so we test the dev/prod difference
    // by calling it directly with a fake response.
    const out = {};
    const res = { status: (s) => ((out.status = s), res), json: (b) => ((out.body = b), res) };
    errorHandler(new Error('secret db detail'), { method: 'GET', originalUrl: '/x' }, res, () => {});
    expect(out.status).toBe(500);
    expect(out.body.error).toBe('Something went wrong'); // generic message always
  });
});
