import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let milk, bread, loggedIn;

// A logged-in agent (keeps cookies) for the seeded demo user or admin.
async function agentFor(email, password) {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
}

beforeAll(async () => {
  await connectTestDb();
  await seed();
  milk = await Product.findOne({ name: 'Toned Milk' }); // ₹28
  bread = await Product.findOne({ name: 'Brown Bread' }); // ₹48
  loggedIn = await agentFor('user@blinkopen.test', 'Demo@1234');
});
afterAll(disconnectTestDb);

describe('cart API', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/cart')).status).toBe(401);
    expect((await request(app).put('/api/cart/items').send({ productId: milk.id, qty: 1 })).status).toBe(401);
  });

  it('starts empty', async () => {
    const res = await loggedIn.get('/api/cart');
    expect(res.body.cart.lines).toEqual([]);
    expect(res.body.cart.grandTotal).toBe(0);
  });

  it('adds items and the SERVER calculates the bill', async () => {
    await loggedIn.put('/api/cart/items').send({ productId: milk.id, qty: 2 }); // 5600
    const res = await loggedIn.put('/api/cart/items').send({ productId: bread.id, qty: 1 }); // 4800
    const c = res.body.cart;
    expect(c.lines).toHaveLength(2);
    expect(c.itemTotal).toBe(10400);
    expect(c.deliveryFee).toBe(2500);
    expect(c.handlingFee).toBe(500);
    expect(c.grandTotal).toBe(13400);
    expect(c.amountToFreeDelivery).toBe(19900 - 10400);
  });

  it('sets absolute quantity and removes the line when qty is 0', async () => {
    await loggedIn.put('/api/cart/items').send({ productId: milk.id, qty: 5 });
    let c = (await loggedIn.get('/api/cart')).body.cart;
    expect(c.lines.find((l) => l.productId === milk.id).qty).toBe(5);
    c = (await loggedIn.put('/api/cart/items').send({ productId: milk.id, qty: 0 })).body.cart;
    expect(c.lines.map((l) => l.name)).toEqual(['Brown Bread']);
  });

  it('IGNORES a tampered price sent by the client', async () => {
    const res = await loggedIn
      .put('/api/cart/items')
      .send({ productId: milk.id, qty: 1, price: 1, unitPrice: 1, grandTotal: 1 });
    expect(res.status).toBe(200);
    const line = res.body.cart.lines.find((l) => l.productId === milk.id);
    expect(line.unitPrice).toBe(2800); // the real DB price
  });

  it('uses the CURRENT db price (admin price change shows up immediately)', async () => {
    await Product.updateOne({ _id: milk._id }, { price: 2900 });
    const c = (await loggedIn.get('/api/cart')).body.cart;
    expect(c.lines.find((l) => l.productId === milk.id).unitPrice).toBe(2900);
    await Product.updateOne({ _id: milk._id }, { price: 2800 });
  });

  it('rejects bad quantities', async () => {
    for (const qty of [-1, 1.5, 11, '2', null, 1e9]) {
      const res = await loggedIn.put('/api/cart/items').send({ productId: milk.id, qty });
      expect(res.status).toBe(400);
    }
  });

  it('rejects bad / injected product ids', async () => {
    for (const productId of ['abc', { $ne: null }, ['x'], 123]) {
      const res = await loggedIn.put('/api/cart/items').send({ productId, qty: 1 });
      expect(res.status).toBe(400);
    }
    const missing = await loggedIn
      .put('/api/cart/items').send({ productId: 'aaaaaaaaaaaaaaaaaaaaaaaa', qty: 1 });
    expect(missing.status).toBe(404);
  });

  it('refuses more than the stock, and out-of-stock items', async () => {
    const scarce = await Product.findOne({ name: 'Paneer' });
    await Product.updateOne({ _id: scarce._id }, { stock: 2 });
    const over = await loggedIn.put('/api/cart/items').send({ productId: scarce.id, qty: 3 });
    expect(over.status).toBe(409);
    expect(over.body.error).toBe('Only 2 left');
    await Product.updateOne({ _id: scarce._id }, { stock: 0 });
    const none = await loggedIn.put('/api/cart/items').send({ productId: scarce.id, qty: 1 });
    expect(none.body.error).toBe('Out of stock');
  });

  it('flags lines that became unavailable and leaves them out of the bill', async () => {
    await Product.updateOne({ _id: bread._id }, { isActive: false });
    const c = (await loggedIn.get('/api/cart')).body.cart;
    expect(c.hasIssues).toBe(true);
    expect(c.lines.find((l) => l.productId === bread.id).issue).toBe('unavailable');
    expect(c.itemTotal).toBe(2800); // only the milk (qty 1)
    await Product.updateOne({ _id: bread._id }, { isActive: true });
  });

  it('clears the cart', async () => {
    const res = await loggedIn.delete('/api/cart');
    expect(res.body.cart.lines).toEqual([]);
  });
});

describe('cart IDOR: users cannot touch each other', () => {
  it("admin's cart is separate from the user's, even if a userId is sent", async () => {
    const user = await agentFor('user@blinkopen.test', 'Demo@1234');
    const admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 3 });

    // The admin tries every trick to see/modify the user's cart.
    const me = (await user.get('/api/auth/me')).body.user;
    const peek = await admin.get(`/api/cart?user=${me._id}&userId=${me._id}`);
    expect(peek.body.cart.lines).toEqual([]);
    await admin.put('/api/cart/items').send({ productId: bread.id, qty: 1, user: me._id, userId: me._id });
    await admin.delete(`/api/cart?user=${me._id}`);

    // The user's cart is untouched: still milk x3, no bread.
    const mine = (await user.get('/api/cart')).body.cart;
    expect(mine.lines.map((l) => [l.name, l.qty])).toEqual([['Toned Milk', 3]]);
  });
});
