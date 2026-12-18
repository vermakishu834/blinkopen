import { describe, it, expect, beforeEach, vi } from 'vitest';
import { api, ApiError, onAuthFailure } from '../src/api/client.js';

const json = (status, body = {}) => new Response(JSON.stringify(body), { status });
let calls;
// Fake server: `script` maps "METHOD path" to a queue of responses.
function fakeServer(script) {
  calls = [];
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    const key = `${opts.method ?? 'GET'} ${url}`;
    calls.push({ key, credentials: opts.credentials });
    const next = script[key]?.shift();
    if (!next) throw new Error(`unexpected call ${key}`);
    return next;
  });
}

describe('api client', () => {
  beforeEach(() => onAuthFailure(() => {}));

  it('always sends cookies (credentials: include)', async () => {
    fakeServer({ 'GET /api/x': [json(200, { ok: 1 })] });
    await api.get('/x');
    expect(calls[0].credentials).toBe('include');
  });

  it('on 401 refreshes once, then retries and succeeds', async () => {
    fakeServer({
      'GET /api/cart': [json(401), json(200, { cart: 'ok' })],
      'POST /api/auth/refresh': [json(200, { ok: true })],
    });
    expect(await api.get('/cart')).toEqual({ cart: 'ok' });
    expect(calls.map((c) => c.key)).toEqual(['GET /api/cart', 'POST /api/auth/refresh', 'GET /api/cart']);
  });

  it('many parallel 401s share ONE refresh call', async () => {
    fakeServer({
      'GET /api/a': [json(401), json(200, { a: 1 })],
      'GET /api/b': [json(401), json(200, { b: 1 })],
      'GET /api/c': [json(401), json(200, { c: 1 })],
      'POST /api/auth/refresh': [json(200)],
    });
    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(calls.filter((c) => c.key === 'POST /api/auth/refresh')).toHaveLength(1);
  });

  it('if refresh fails: notifies the app and throws a 401 ApiError (no retry loop)', async () => {
    const handler = vi.fn();
    onAuthFailure(handler);
    fakeServer({
      'GET /api/orders': [json(401, { error: 'Please log in' })],
      'POST /api/auth/refresh': [json(401)],
    });
    await expect(api.get('/orders')).rejects.toMatchObject({ status: 401, message: 'Please log in' });
    expect(handler).toHaveBeenCalledOnce();
    expect(calls).toHaveLength(2);
  });

  it('a 401 on /auth/login (wrong password) does NOT try to refresh', async () => {
    fakeServer({ 'POST /api/auth/login': [json(401, { error: 'Invalid email or password' })] });
    await expect(api.post('/auth/login', { email: 'a', password: 'b' }))
      .rejects.toThrow('Invalid email or password');
    expect(calls).toHaveLength(1);
  });

  it('turns server errors and validation details into ApiError', async () => {
    fakeServer({ 'POST /api/x': [json(400, { error: 'Validation failed', details: [{ field: 'qty', message: 'bad' }] })] });
    const err = await api.post('/x', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.details[0].field).toBe('qty');
  });

  it('gives a friendly error when the network is down', async () => {
    globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('fetch failed')));
    await expect(api.get('/x')).rejects.toMatchObject({ status: 0 });
  });
});

describe('api client timeout', () => {
  it('gives every request an abort signal so it cannot hang forever', async () => {
    let signal;
    globalThis.fetch = vi.fn(async (_url, opts) => { signal = opts.signal; return json(200, {}); });
    await api.get('/x');
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
