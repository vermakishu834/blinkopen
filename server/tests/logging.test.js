import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import Cart from '../src/models/Cart.js';
import RefreshToken from '../src/models/RefreshToken.js';
import { seed } from '../src/seed/seed.js';
import { setLogSink, cleanFields, logSecurity, emailId } from '../src/utils/logger.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';
import { UPLOAD_PATH } from '../src/config/paths.js';
import fs from 'node:fs';

let lines = [];
const events = (name) => lines.filter((l) => l.event === name);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

beforeAll(async () => { await connectTestDb(); await seed(); });
afterAll(async () => { fs.rmSync(UPLOAD_PATH, { recursive: true, force: true }); await disconnectTestDb(); });
beforeEach(() => { lines = []; setLogSink((l) => lines.push(JSON.parse(l))); });

const login = (email, password, ip = freshIp()) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });
const agentFor = async (email, password) => {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
};

describe('M-4: the logger itself', () => {
  it('drops anything that looks sensitive, even if passed by mistake', () => {
    const out = cleanFields({ userId: 'u1', password: 'x', refreshToken: 'y', cookie: 'z', passwordHash: 'h', Authorization: 'Bearer a', ip: '1.2.3.4' });
    expect(out).toEqual({ userId: 'u1', ip: '1.2.3.4' });
  });
  it('one event = one line (newlines in user text cannot forge extra log entries)', () => {
    const raw = [];
    setLogSink((l) => raw.push(l));
    logSecurity('test', { note: 'a\n{"event":"admin.fake"}' });
    expect(raw).toHaveLength(1);
    expect(raw[0].includes('\n')).toBe(false);
    expect(JSON.parse(raw[0]).event).toBe('test');
  });
  it('emails become a short fingerprint, the same each time', () => {
    expect(emailId('A@x.com')).toBe(emailId('a@x.com'));
    expect(emailId('a@x.com')).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('M-4: authentication events', () => {
  it('logs failed and successful logins WITHOUT the password, token or plain email', async () => {
    await login('user@blinkopen.test', 'totally-wrong-password');
    await login('user@blinkopen.test', 'Demo@1234');
    const fail = events('auth.login.failure')[0];
    expect(fail.emailId).toBe(emailId('user@blinkopen.test'));
    expect(fail.ip).toBeTruthy();
    expect(events('auth.login.success')[0].userId).toMatch(/^[0-9a-f]{24}$/);
    const everything = JSON.stringify(lines);
    for (const secret of ['totally-wrong-password', 'Demo@1234', 'user@blinkopen.test', 'eyJ', '$2b$']) {
      expect(everything).not.toContain(secret);
    }
  });

  it('logs token-theft detection (refresh token reuse)', async () => {
    const res = await login('admin@blinkopen.test', 'Admin@1234');
    const old = res.headers['set-cookie'].find((c) => c.startsWith('refresh_token=')).split(';')[0];
    await request(app).post('/api/auth/refresh').set('Cookie', old);
    await RefreshToken.updateMany({ rotatedAt: { $ne: null } }, { rotatedAt: new Date(Date.now() - 60_000) });
    await request(app).post('/api/auth/refresh').set('Cookie', old); // replay after the race window
    expect(events('auth.refresh.reuse_detected')).toHaveLength(1);
  });

  it('logs rate-limit hits', async () => {
    const ip = freshIp();
    for (let i = 0; i < 6; i++) await login('nobody@x.com', `guess-${i}`, ip);
    const hit = events('ratelimit.exceeded')[0];
    expect(hit).toMatchObject({ limiter: 'loginLimiter', path: '/api/auth/login' });
  });
});

describe('M-4: access and admin audit trail', () => {
  it('logs a 403 with who tried what', async () => {
    const user = await agentFor('user@blinkopen.test', 'Demo@1234');
    lines = [];
    await user.get('/api/admin/orders');
    const e = events('access.forbidden')[0];
    expect(e).toMatchObject({ method: 'GET', path: '/api/admin/orders' });
    expect(e.userId).toMatch(/^[0-9a-f]{24}$/);
  });

  it('records every admin write with the admin id', async () => {
    const admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
    const adminId = (await admin.get('/api/auth/me')).body.user._id;
    const cat = (await request(app).get('/api/categories')).body.items[0]._id;
    lines = [];

    const up = await admin.post('/api/admin/uploads').attach('image', PNG, { filename: 'a.png', contentType: 'image/png' });
    const created = await admin.post('/api/admin/products').send({ name: 'Audit Item', category: cat, weight: '1 kg', mrp: 100, price: 90, stock: 5, image: up.body.url });
    const pid = created.body.product._id;
    await admin.put(`/api/admin/products/${pid}`).send({ name: 'Audit Item', category: cat, weight: '1 kg', mrp: 100, price: 80, stock: 5, image: '' });
    await admin.patch(`/api/admin/products/${pid}/stock`).send({ stock: 9 });
    await admin.delete(`/api/admin/products/${pid}`);

    const actions = lines.filter((l) => l.event.startsWith('admin.')).map((l) => l.event);
    expect(actions).toEqual(['admin.upload', 'admin.product.create', 'admin.product.update', 'admin.product.stock', 'admin.product.delete']);
    for (const l of lines.filter((x) => x.event.startsWith('admin.'))) expect(l.adminId).toBe(adminId);
  });

  it('records admin order-status changes and customer order placement', async () => {
    const user = await agentFor('user@blinkopen.test', 'Demo@1234');
    const admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
    const milk = await Product.findOne({ name: 'Toned Milk' });
    const addr = (await user.get('/api/addresses')).body.items[0]._id;
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 1 });
    lines = [];
    const order = (await user.post('/api/orders').send({ addressId: addr, slot: 'express' })).body.order;
    await admin.patch(`/api/admin/orders/${order._id}/status`).send({ status: 'cancelled' });
    expect(events('order.placed')[0]).toMatchObject({ orderId: order._id, total: order.grandTotal });
    expect(events('admin.order.status')[0]).toMatchObject({ orderId: order._id, status: 'cancelled' });
    await Promise.all([Order.deleteMany({}), Cart.deleteMany({})]);
  });
});
