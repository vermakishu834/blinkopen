import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import { seed } from '../src/seed/seed.js';
import { MAX_OPEN_ORDERS } from '../src/config/constants.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let user, admin, milk, userAddr, adminAddr;
const agentFor = async (email, password) => {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
};
const buy = async (agent, addressId) => {
  await agent.put('/api/cart/items').send({ productId: milk.id, qty: 1 });
  return agent.post('/api/orders').send({ addressId, slot: 'express' });
};

beforeAll(async () => {
  await connectTestDb();
  await seed();
  user = await agentFor('user@blinkopen.test', 'Demo@1234');
  admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
  milk = await Product.findOne({ name: 'Toned Milk' });
  userAddr = (await user.get('/api/addresses')).body.items[0]._id;
  adminAddr = (await admin.post('/api/addresses').send({ line1: '1 Test Rd', city: 'Pune', pincode: '411001', phone: '9123456780' })).body.address._id;
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([Cart.deleteMany({}), Order.deleteMany({})]);
  await Product.updateMany({}, { stock: 500 });
});

describe('L-7: at most 5 open orders per user', () => {
  it(`allows ${MAX_OPEN_ORDERS}, refuses the next one, and keeps the cart`, async () => {
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) expect((await buy(user, userAddr)).status).toBe(201);
    const sixth = await buy(user, userAddr);
    expect(sixth.status).toBe(429);
    expect(sixth.body.error).toMatch(/on the way/);
    expect((await user.get('/api/cart')).body.cart.lines).toHaveLength(1); // nothing was lost
    expect(await Order.countDocuments()).toBe(MAX_OPEN_ORDERS);
  });

  it('delivered orders stop counting (automatic delivery after the ETA)', async () => {
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) await buy(user, userAddr);
    await Order.updateOne({}, { etaAt: new Date(Date.now() - 1000) }); // one arrives
    expect((await buy(user, userAddr)).status).toBe(201);
  });

  it('cancelled orders stop counting', async () => {
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) await buy(user, userAddr);
    const id = (await Order.findOne())._id;
    await admin.patch(`/api/admin/orders/${id}/status`).send({ status: 'cancelled' });
    expect((await buy(user, userAddr)).status).toBe(201);
  });

  it('an admin-locked "delivered" order does not count, a locked "packing" one does', async () => {
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) await buy(user, userAddr);
    const [first, second] = await Order.find().sort({ placedAt: 1 });
    await admin.patch(`/api/admin/orders/${first._id}/status`).send({ status: 'packing' }); // still open
    expect((await buy(user, userAddr)).status).toBe(429);
    await admin.patch(`/api/admin/orders/${second._id}/status`).send({ status: 'delivered' });
    expect((await buy(user, userAddr)).status).toBe(201);
  });

  it("is per user: someone else's open orders don't count against you", async () => {
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) await buy(user, userAddr);
    expect((await buy(admin, adminAddr)).status).toBe(201);
  });
});
