import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import { seed } from '../src/seed/seed.js';
import { deriveStatus, trackingView } from '../src/services/orderStatus.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

const MIN = 60 * 1000;
const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const order = (over = {}) => ({
  placedAt: new Date(t0), etaAt: new Date(t0 + 10 * MIN), status: 'placed', statusLocked: false, ...over,
});

describe('deriveStatus (10-minute delivery)', () => {
  it.each([
    [0, 'placed'],
    [1 * MIN, 'placed'], // before 15% (1.5 min)
    [2 * MIN, 'packing'],
    [4.9 * MIN, 'packing'],
    [5 * MIN, 'out_for_delivery'], // 50%
    [9.9 * MIN, 'out_for_delivery'],
    [10 * MIN, 'delivered'],
    [60 * MIN, 'delivered'],
  ])('after %i ms -> %s', (elapsed, expected) => {
    expect(deriveStatus(order(), t0 + elapsed)).toBe(expected);
  });

  it('respects an admin override and cancellation', () => {
    expect(deriveStatus(order({ status: 'packing', statusLocked: true }), t0 + 60 * MIN)).toBe('packing');
    expect(deriveStatus(order({ status: 'cancelled' }), t0 + 60 * MIN)).toBe('cancelled');
  });
});

describe('trackingView', () => {
  it('marks steps done/current and counts down', () => {
    const v = trackingView(order(), t0 + 6 * MIN);
    expect(v.status).toBe('out_for_delivery');
    expect(v.steps.map((s) => [s.key, s.done, s.current])).toEqual([
      ['placed', true, false], ['packing', true, false],
      ['out_for_delivery', false, true], ['delivered', false, false],
    ]);
    expect(v.secondsRemaining).toBe(4 * 60);
  });
  it('shows 0 seconds when delivered or cancelled and no done steps when cancelled', () => {
    expect(trackingView(order(), t0 + 30 * MIN).secondsRemaining).toBe(0);
    const c = trackingView(order({ status: 'cancelled' }), t0);
    expect(c.secondsRemaining).toBe(0);
    expect(c.steps.some((s) => s.done || s.current)).toBe(false);
  });
});

describe('order tracking API', () => {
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
  beforeEach(() => Promise.all([Cart.deleteMany({}), Order.deleteMany({})]));

  const place = async () => {
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 1 });
    return (await user.post('/api/orders').send({ addressId: userAddr, slot: 'express' })).body.order;
  };
  // Pretend `minutes` have passed by moving the order's timestamps into the past.
  const ageOrder = (id, minutes) =>
    Order.findById(id).then((o) =>
      Order.updateOne({ _id: id }, {
        placedAt: new Date(o.placedAt.getTime() - minutes * MIN),
        etaAt: new Date(o.etaAt.getTime() - minutes * MIN),
      }));

  it('a new order starts as "placed" with a countdown', async () => {
    const o = await place();
    expect(o.status).toBe('placed');
    expect(o.tracking.steps).toHaveLength(4);
    expect(o.tracking.secondsRemaining).toBeGreaterThan(0);
    expect(o.tracking.secondsRemaining).toBeLessThanOrEqual(15 * 60);
    expect(o.statusLocked).toBeUndefined(); // internal field not exposed
  });

  it('status advances with time, and ends at delivered', async () => {
    const o = await place();
    await ageOrder(o._id, 7); // 8-15 min delivery: at least halfway
    expect((await user.get(`/api/orders/${o._id}`)).body.order.status).toBe('out_for_delivery');
    await ageOrder(o._id, 30);
    const done = (await user.get(`/api/orders/${o._id}`)).body.order;
    expect(done.status).toBe('delivered');
    expect(done.tracking.secondsRemaining).toBe(0);
    expect((await user.get('/api/orders')).body.items[0].status).toBe('delivered');
  });

  it('users cannot change an order status (no such route, body ignored)', async () => {
    const o = await place();
    expect((await user.patch(`/api/orders/${o._id}`).send({ status: 'delivered' })).status).toBe(404);
    expect((await user.put(`/api/orders/${o._id}/status`).send({ status: 'delivered' })).status).toBe(404);
    expect((await user.get(`/api/orders/${o._id}`)).body.order.status).toBe('placed');
  });

  it("another user still cannot see this order's tracking", async () => {
    const o = await place();
    expect((await admin.get(`/api/orders/${o._id}`)).status).toBe(404);
  });
});
