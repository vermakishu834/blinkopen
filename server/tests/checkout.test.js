import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Address from '../src/models/Address.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let user, admin, milk, bread, userAddr, adminAddr;

async function agentFor(email, password) {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
}
const addr = (over = {}) => ({
  label: 'Office', line1: '5 Test Road', city: 'Pune', pincode: '411001', phone: '9123456780', ...over,
});

beforeAll(async () => {
  await connectTestDb();
  await seed();
  user = await agentFor('user@blinkopen.test', 'Demo@1234');
  admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
  milk = await Product.findOne({ name: 'Toned Milk' }); // ₹28
  bread = await Product.findOne({ name: 'Brown Bread' }); // ₹48
  userAddr = (await user.get('/api/addresses')).body.items[0]._id;
  adminAddr = (await admin.post('/api/addresses').send(addr())).body.address._id;
});
afterAll(disconnectTestDb);

beforeEach(async () => {
  await Promise.all([Cart.deleteMany({}), Order.deleteMany({})]);
  await Product.updateMany({}, { stock: 50, isActive: true });
  await Product.updateOne({ _id: milk._id }, { price: 2800 });
});

const add = (agent, product, qty) => agent.put('/api/cart/items').send({ productId: product.id, qty });
const checkout = (agent, body = {}) =>
  agent.post('/api/orders').send({ addressId: userAddr, slot: 'express', ...body });

describe('addresses', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/addresses')).status).toBe(401);
  });

  it('create / list / update / delete my own address', async () => {
    const c = await user.post('/api/addresses').send(addr());
    expect(c.status).toBe(201);
    const id = c.body.address._id;
    const u = await user.put(`/api/addresses/${id}`).send(addr({ city: 'Nashik' }));
    expect(u.body.address.city).toBe('Nashik');
    expect((await user.delete(`/api/addresses/${id}`)).status).toBe(200);
    expect((await user.delete(`/api/addresses/${id}`)).status).toBe(404);
  });

  it('IDOR: cannot read, edit, delete or reassign someone else\'s address', async () => {
    const edit = await user.put(`/api/addresses/${adminAddr}`).send(addr({ city: 'Hacked' }));
    expect(edit.status).toBe(404);
    expect((await user.delete(`/api/addresses/${adminAddr}`)).status).toBe(404);
    const list = (await user.get('/api/addresses')).body.items.map((a) => a._id);
    expect(list).not.toContain(adminAddr);
    // Trying to steal ownership through the body is ignored.
    const me = (await user.get('/api/auth/me')).body.user._id;
    const mine = (await user.post('/api/addresses').send({ ...addr(), user: 'aaaaaaaaaaaaaaaaaaaaaaaa' })).body.address;
    expect(mine.user).toBe(me);
    const still = await Address.findById(adminAddr);
    expect(still.city).toBe('Pune');
  });

  it('strips HTML from address text and validates pincode/phone', async () => {
    const res = await user.post('/api/addresses').send(addr({ line1: '<script>alert(1)</script>12 Street' }));
    expect(res.body.address.line1).toBe('12 Street');
    const upd = await user.put(`/api/addresses/${res.body.address._id}`)
      .send(addr({ line1: '<img src=x onerror=alert(1)>9 Lane' }));
    expect(upd.body.address.line1).toBe('9 Lane');
    expect((await user.post('/api/addresses').send(addr({ pincode: '12' }))).status).toBe(400);
    expect((await user.post('/api/addresses').send(addr({ phone: 'abc' }))).status).toBe(400);
  });
});

describe('checkout', () => {
  it('places an order: server prices it, reduces stock, clears the cart', async () => {
    await add(user, milk, 2); // 5600
    await add(user, bread, 1); // 4800
    const res = await checkout(user);
    expect(res.status).toBe(201);
    const o = res.body.order;
    expect(o.itemTotal).toBe(10400);
    expect(o.deliveryFee).toBe(2500);
    expect(o.handlingFee).toBe(500);
    expect(o.grandTotal).toBe(13400);
    expect(o.items.map((i) => [i.name, i.qty, i.unitPrice])).toEqual(
      expect.arrayContaining([['Toned Milk', 2, 2800], ['Brown Bread', 1, 4800]])
    );
    expect(o.addressSnapshot.pincode).toBe('400001');
    expect(o.status).toBe('placed');
    expect((await Product.findById(milk._id)).stock).toBe(48);
    expect((await user.get('/api/cart')).body.cart.lines).toEqual([]);
  });

  it('TAMPERED PRICE: totals/items/prices sent by the client are ignored', async () => {
    await add(user, milk, 1);
    const res = await checkout(user, {
      grandTotal: 1, itemTotal: 1, deliveryFee: 0, price: 1,
      items: [{ productId: bread.id, qty: 99, price: 1 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.order.grandTotal).toBe(2800 + 2500 + 500); // real DB price
    expect(res.body.order.items).toHaveLength(1); // the fake "bread x99" was never used
    expect((await Product.findById(bread._id)).stock).toBe(50);
  });

  it('empty cart, bad slot, bad address id are rejected', async () => {
    expect((await checkout(user)).status).toBe(400); // empty cart
    await add(user, milk, 1);
    expect((await checkout(user, { slot: 'free-money' })).status).toBe(400);
    expect((await checkout(user, { addressId: { $ne: null } })).status).toBe(400);
    expect((await checkout(user, { addressId: 'bad' })).status).toBe(400);
  });

  it('cannot ship to someone else\'s address, and the cart is kept', async () => {
    await add(user, milk, 1);
    const res = await checkout(user, { addressId: adminAddr });
    expect(res.status).toBe(404);
    expect((await user.get('/api/cart')).body.cart.lines).toHaveLength(1);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('refuses unserviceable pincodes without touching cart or stock', async () => {
    const far = (await user.post('/api/addresses').send(addr({ pincode: '900001' }))).body.address._id;
    await add(user, milk, 1);
    const res = await checkout(user, { addressId: far });
    expect(res.status).toBe(400);
    expect((await user.get('/api/cart')).body.cart.lines).toHaveLength(1);
    expect((await Product.findById(milk._id)).stock).toBe(50);
  });

  it('rolls back everything if one item sold out after it was added to the cart', async () => {
    await add(user, milk, 2);
    await add(user, bread, 3);
    await Product.updateOne({ _id: bread._id }, { stock: 1 }); // someone else bought it
    const res = await checkout(user);
    expect(res.status).toBe(409);
    expect(await Order.countDocuments()).toBe(0);
    expect((await Product.findById(milk._id)).stock).toBe(50); // milk stock NOT lost
    expect((await user.get('/api/cart')).body.cart.lines).toHaveLength(2); // cart restored
  });

  it('RACE: two buyers, one item left -> exactly one wins, stock never negative', async () => {
    await Product.updateOne({ _id: milk._id }, { stock: 1 });
    await add(user, milk, 1);
    await add(admin, milk, 1);
    const [a, b] = await Promise.all([
      checkout(user),
      admin.post('/api/orders').send({ addressId: adminAddr, slot: 'express' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await Order.countDocuments()).toBe(1);
    expect((await Product.findById(milk._id)).stock).toBe(0);
  });

  it('DOUBLE-CLICK: the same cart checked out twice in parallel makes one order', async () => {
    await add(user, milk, 2);
    const results = await Promise.all([checkout(user), checkout(user), checkout(user)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await Order.countDocuments()).toBe(1);
    expect((await Product.findById(milk._id)).stock).toBe(48); // taken once, not 3 times
  });

  it('old orders keep their price after the product price changes', async () => {
    await add(user, milk, 1);
    const id = (await checkout(user)).body.order._id;
    await Product.updateOne({ _id: milk._id }, { price: 2999 });
    const o = (await user.get(`/api/orders/${id}`)).body.order;
    expect(o.items[0].unitPrice).toBe(2800);
  });
});

describe('orders: IDOR', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/orders')).status).toBe(401);
    expect((await request(app).post('/api/orders').send({})).status).toBe(401);
  });

  it("a user cannot view another user's order (404), nor see it in their list", async () => {
    await add(user, milk, 1);
    const orderId = (await checkout(user)).body.order._id;

    const attacker = admin; // a different logged-in account (role doesn't matter here)
    const peek = await attacker.get(`/api/orders/${orderId}`);
    expect(peek.status).toBe(404);
    expect(peek.body.order).toBeUndefined();
    expect((await attacker.get('/api/orders')).body.items).toEqual([]);
    // Query/body tricks don't help either.
    const me = (await user.get('/api/auth/me')).body.user._id;
    expect((await attacker.get(`/api/orders?user=${me}&userId=${me}`)).body.items).toEqual([]);

    // The owner still sees it.
    expect((await user.get(`/api/orders/${orderId}`)).status).toBe(200);
    expect((await user.get('/api/orders')).body.items).toHaveLength(1);
  });
});
