// ONE place that proves the security promises. Run just this file with:  npm run test:security
// Each test is an ATTACK; it passes when the attack FAILS safely. See SECURITY.md for the explanations.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import User from '../src/models/User.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let user, admin, milk, userAddr;
const agentFor = async (email, password) => {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
};

beforeAll(async () => {
  await connectTestDb();
  await seed();
  user = await agentFor('user@blinkopen.test', 'Demo@1234');
  admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
  milk = await Product.findOne({ name: 'Toned Milk' });
  userAddr = (await user.get('/api/addresses')).body.items[0]._id;
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([Cart.deleteMany({}), Order.deleteMany({})]);
  await Product.updateMany({}, { stock: 50, isActive: true });
});

// ───────────────────────── The 5 attacks you asked for ─────────────────────────
describe('REQUIRED 1: access another user\'s order (IDOR)', () => {
  it('fails: 404, and the order is not leaked in lists or by query tricks', async () => {
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 1 });
    const order = (await user.post('/api/orders').send({ addressId: userAddr, slot: 'express' })).body.order;

    const res = await admin.get(`/api/orders/${order._id}`); // a different logged-in account
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain(order._id);
    expect((await admin.get(`/api/orders?user=${order.user}`)).body.items).toEqual([]);
    expect((await user.get(`/api/orders/${order._id}`)).status).toBe(200); // owner still can
  });
});

describe('REQUIRED 2: call an admin route as a normal user', () => {
  it('fails: 403 and nothing changes', async () => {
    const before = await Product.countDocuments();
    const create = await user.post('/api/admin/products').send({
      name: 'Hacked', category: String(milk.category), weight: '1 kg', mrp: 100, price: 1, stock: 99,
    });
    expect(create.status).toBe(403);
    expect((await user.patch(`/api/admin/products/${milk.id}/stock`).send({ stock: 0 })).status).toBe(403);
    expect((await user.get('/api/admin/orders')).status).toBe(403);
    expect(await Product.countDocuments()).toBe(before);
    expect((await Product.findById(milk._id)).stock).toBe(50);
  });
});

describe('REQUIRED 3: checkout with a tampered price', () => {
  it('fails: the server charges the database price', async () => {
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 1, price: 1 });
    const res = await user.post('/api/orders').send({
      addressId: userAddr, slot: 'express', price: 1, total: 1, grandTotal: 1,
      items: [{ productId: milk.id, qty: 1, unitPrice: 1 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.order.items[0].unitPrice).toBe(milk.price);
    expect(res.body.order.grandTotal).toBe(milk.price + 2500 + 500);
  });
});

describe('REQUIRED 4: NoSQL injection payload in login', () => {
  it('fails: no session, no cookie, nobody logged in', async () => {
    const payloads = [
      { email: { $gt: '' }, password: { $gt: '' } },
      { email: { $ne: null }, password: { $ne: null } },
      { email: { $regex: '^admin' }, password: 'x' },
      { email: 'admin@blinkopen.test', password: { $ne: 'wrong' } },
      JSON.parse('{"email":{"$where":"1==1"},"password":"x"}'),
    ];
    for (const body of payloads) {
      const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', freshIp()).send(body);
      expect([400, 401]).toContain(res.status);
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });
});

describe('REQUIRED 5: brute-force login past the rate limit', () => {
  it('fails: locked out after 5 tries, even with the right password', async () => {
    const ip = freshIp();
    const login = (password) => request(app).post('/api/auth/login').set('X-Forwarded-For', ip)
      .send({ email: 'user@blinkopen.test', password });
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await login(`wrong-pass-${i}`)).status);
    expect(codes).toEqual([401, 401, 401, 401, 401]);
    expect((await login('wrong-again')).status).toBe(429);
    expect((await login('Demo@1234')).status).toBe(429);
  });
});

// ───────────────────── Extra guarantees (so no route is ever forgotten) ─────────────────────
// Walk every route Express knows about and look at the middleware in front of it.
function listRoutes(app) {
  const out = [];
  const walk = (stack, prefix, inherited) => {
    let chain = [...inherited]; // middleware applied so far, in order
    for (const layer of stack) {
      if (layer.route) {
        const handlers = layer.route.stack.map((l) => l.name);
        for (const method of Object.keys(layer.route.methods)) {
          out.push({ method: method.toUpperCase(), path: (prefix + layer.route.path).replace(/(.)\/$/, '$1'), chain: [...chain, ...handlers] });
        }
      } else if (layer.name === 'router' && layer.handle.stack) {
        const mount = layer.regexp.source
          .replace('\\/?(?=\\/|$)', '').replace(/^\^/, '').replace(/\\\//g, '/');
        walk(layer.handle.stack, prefix + mount, chain);
      } else {
        chain = [...chain, layer.name]; // router.use(requireAuth) style middleware
      }
    }
  };
  walk(app._router.stack, '', []);
  return out;
}

const PUBLIC = [
  'GET /api/health',
  'POST /api/auth/signup', 'POST /api/auth/login', 'POST /api/auth/refresh', 'POST /api/auth/logout',
  'GET /api/categories', 'GET /api/products', 'GET /api/products/bestsellers', 'GET /api/products/:id',
  'GET /api/delivery/check',
];

describe('route coverage: no endpoint is accidentally unprotected', () => {
  const routes = listRoutes(app).filter((r) => r.path.startsWith('/api'));

  it('finds the routes (sanity check of the scanner)', () => {
    expect(routes.length).toBeGreaterThan(25);
    expect(routes.some((r) => r.path === '/api/admin/orders/:id/status')).toBe(true);
  });

  it('every route NOT on the public allow-list requires login', () => {
    const open = routes.filter((r) => !PUBLIC.includes(`${r.method} ${r.path}`) && !r.chain.includes('requireAuth'));
    expect(open.map((r) => `${r.method} ${r.path}`)).toEqual([]);
  });

  it('every /api/admin route requires login THEN the admin role (in that order)', () => {
    const admins = routes.filter((r) => r.path.startsWith('/api/admin'));
    expect(admins.length).toBeGreaterThanOrEqual(8);
    for (const r of admins) {
      const a = r.chain.indexOf('requireAuth');
      const b = r.chain.indexOf('requireAdmin');
      expect(a, `${r.method} ${r.path} needs requireAuth`).toBeGreaterThanOrEqual(0);
      expect(b, `${r.method} ${r.path} needs requireAdmin`).toBeGreaterThan(a);
    }
  });

  it('the public allow-list contains only routes that exist (no stale entries)', () => {
    const all = routes.map((r) => `${r.method} ${r.path}`);
    for (const p of PUBLIC) expect(all).toContain(p);
  });

  it('M-3: every /api route sits behind the global flood guard', () => {
    const unguarded = routes.filter((r) => !r.chain.includes('globalLimiter'));
    expect(unguarded.map((r) => `${r.method} ${r.path}`)).toEqual([]);
  });

  it('M-3: token refresh and logout have their own limiter', () => {
    for (const p of ['POST /api/auth/refresh', 'POST /api/auth/logout']) {
      const r = routes.find((x) => `${x.method} ${x.path}` === p);
      expect(r.chain).toContain('refreshLimiter');
    }
  });

  it('login and signup are rate limited', () => {
    for (const p of ['POST /api/auth/login', 'POST /api/auth/signup']) {
      const r = routes.find((x) => `${x.method} ${x.path}` === p);
      expect(r.chain.some((n) => /Limiter$/.test(n))).toBe(true);
    }
  });
});

describe('token handling', () => {
  const secret = process.env.JWT_ACCESS_SECRET;
  const uid = async () => String((await User.findOne({ email: 'user@blinkopen.test' }))._id);
  const me = (token) => request(app).get('/api/auth/me').set('Cookie', `access_token=${token}`);

  it('accepts a correctly signed token (control)', async () => {
    expect((await me(jwt.sign({ sub: await uid() }, secret, { expiresIn: 60 }))).status).toBe(200);
  });
  it('rejects an expired token', async () => {
    expect((await me(jwt.sign({ sub: await uid() }, secret, { expiresIn: -10 }))).status).toBe(401);
  });
  it('rejects a token signed with the wrong secret', async () => {
    expect((await me(jwt.sign({ sub: await uid() }, 'attacker-secret-attacker-secret-1234', { expiresIn: 60 }))).status).toBe(401);
  });
  it('rejects a token for a user that no longer exists', async () => {
    expect((await me(jwt.sign({ sub: 'aaaaaaaaaaaaaaaaaaaaaaaa' }, secret, { expiresIn: 60 }))).status).toBe(401);
  });
  it('rejects the refresh token used as an access token', async () => {
    const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', freshIp())
      .send({ email: 'user@blinkopen.test', password: 'Demo@1234' });
    const refresh = res.headers['set-cookie'].find((c) => c.startsWith('refresh_token=')).split(';')[0].split('=')[1];
    expect((await me(refresh)).status).toBe(401);
  });
});

describe('production-mode behaviour', () => {
  async function loadInProduction(path) {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('JWT_ACCESS_SECRET', 'a'.repeat(60));
    vi.stubEnv('JWT_REFRESH_SECRET', 'b'.repeat(60));
    const mod = await import(path);
    vi.unstubAllEnvs();
    return mod;
  }

  it('auth cookies get the Secure flag, httpOnly and SameSite=Strict', async () => {
    const { ACCESS_COOKIE, REFRESH_COOKIE } = await loadInProduction('../src/config/cookies.js');
    for (const c of [ACCESS_COOKIE, REFRESH_COOKIE]) {
      expect(c).toMatchObject({ httpOnly: true, secure: true, sameSite: 'strict' });
    }
    expect(ACCESS_COOKIE.maxAge).toBe(15 * 60 * 1000);
    expect(REFRESH_COOKIE.maxAge).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('500 errors never include stack traces or internal messages', async () => {
    const { errorHandler } = await loadInProduction('../src/middleware/errorHandler.js');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const out = {};
    const res = { status: (s) => ((out.status = s), res), json: (b) => ((out.body = b), res) };
    errorHandler(new Error('connection to mongodb://user:pass@secret-host failed'), { method: 'GET', originalUrl: '/x' }, res, () => {});
    expect(out.status).toBe(500);
    expect(out.body).toEqual({ error: 'Something went wrong' });
    expect(JSON.stringify(out.body)).not.toMatch(/mongodb|secret-host|stack|at /i);
    expect(spy).toHaveBeenCalled(); // but it IS logged on the server
    spy.mockRestore();
  });

  it('refuses to start without strong secrets', async () => {
    vi.resetModules();
    vi.stubEnv('JWT_ACCESS_SECRET', 'short');
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit'); });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(import('../src/config/env.js')).rejects.toThrow('exit');
    vi.unstubAllEnvs();
    exit.mockRestore();
    err.mockRestore();
  });
});

describe('information disclosure', () => {
  it('password hashes and refresh-token hashes never appear in any API response', async () => {
    const bodies = [
      JSON.stringify((await user.get('/api/auth/me')).body),
      JSON.stringify((await admin.get('/api/admin/orders')).body),
      JSON.stringify((await user.get('/api/orders')).body),
    ].join('');
    expect(bodies).not.toMatch(/\$2[aby]\$/);
    expect(bodies).not.toMatch(/passwordHash|tokenHash/);
  });

  it('unknown routes and bad ids give generic errors', async () => {
    const r = await request(app).get('/api/products/not-an-id');
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toMatch(/Cast|ObjectId|mongoose/i);
  });
});
