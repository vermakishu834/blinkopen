import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let user, admin;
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
  const milk = await Product.findOne({ name: 'Toned Milk' });
  const addressId = (await user.get('/api/addresses')).body.items[0]._id;
  for (let i = 0; i < 2; i++) {
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 1 });
    await user.post('/api/orders').send({ addressId, slot: 'express' });
  }
});
afterAll(disconnectTestDb);

describe('GET /api/admin/users', () => {
  it('is for admins only', async () => {
    expect((await request(app).get('/api/admin/users')).status).toBe(401);
    expect((await user.get('/api/admin/users')).status).toBe(403);
  });
  it('lists users with their order count', async () => {
    const { status, body } = await admin.get('/api/admin/users');
    expect(status).toBe(200);
    expect(body.total).toBe(2);
    const byEmail = Object.fromEntries(body.items.map((u) => [u.email, u]));
    expect(byEmail['user@blinkopen.test'].orderCount).toBe(2);
    expect(byEmail['admin@blinkopen.test']).toMatchObject({ role: 'admin', orderCount: 0 });
  });
  it('sends ONLY the fields the page needs (no password hash, address or phone)', async () => {
    const { body } = await admin.get('/api/admin/users');
    for (const u of body.items) expect(Object.keys(u).sort()).toEqual(['_id', 'createdAt', 'email', 'name', 'orderCount', 'role']);
    expect(JSON.stringify(body)).not.toMatch(/\$2[aby]\$|9876543210/);
  });
  it('searches by name or email, and treats special characters as plain text', async () => {
    expect((await admin.get('/api/admin/users').query({ q: 'ADMIN@' })).body.total).toBe(1);
    expect((await admin.get('/api/admin/users').query({ q: 'demo user' })).body.total).toBe(1);
    expect((await admin.get('/api/admin/users').query({ q: '.*' })).body.total).toBe(0);
  });
  it('pages, and rejects bad paging or object injection', async () => {
    const p2 = (await admin.get('/api/admin/users?limit=1&page=2')).body;
    expect(p2.items).toHaveLength(1);
    expect(p2.pages).toBe(2);
    expect((await admin.get('/api/admin/users?limit=9999')).status).toBe(400);
    expect((await admin.get('/api/admin/users?q[a]=1')).status).toBe(400);
  });
});
