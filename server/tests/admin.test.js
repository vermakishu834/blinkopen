import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Category from '../src/models/Category.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import { UPLOAD_PATH } from '../src/config/paths.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

let user, admin, anon, milk, cat, userAddr;

const agentFor = async (email, password) => {
  const a = request.agent(app);
  await a.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email, password });
  return a;
};
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF\0'), Buffer.alloc(64)]);
const newProduct = (over = {}) => ({
  name: 'Test Juice', category: String(cat._id), weight: '200 ml', mrp: 5000, price: 4500,
  stock: 10, ...over,
});

beforeAll(async () => {
  await connectTestDb();
  await seed();
  user = await agentFor('user@blinkopen.test', 'Demo@1234');
  admin = await agentFor('admin@blinkopen.test', 'Admin@1234');
  anon = request(app);
  milk = await Product.findOne({ name: 'Toned Milk' });
  cat = await Category.findOne({ slug: 'beverages' });
  userAddr = (await user.get('/api/addresses')).body.items[0]._id;
});
afterAll(async () => {
  fs.rmSync(UPLOAD_PATH, { recursive: true, force: true });
  await disconnectTestDb();
});
beforeEach(async () => {
  await Promise.all([Cart.deleteMany({}), Order.deleteMany({})]);
  await Product.deleteMany({ name: 'Test Juice' });
  await Product.updateMany({}, { stock: 50, isActive: true });
});

const id = '/aaaaaaaaaaaaaaaaaaaaaaaa';
const ADMIN_ROUTES = [
  ['get', '/api/admin/products'],
  ['post', '/api/admin/products'],
  ['put', `/api/admin/products${id}`],
  ['patch', `/api/admin/products${id}/stock`],
  ['delete', `/api/admin/products${id}`],
  ['post', '/api/admin/uploads'],
  ['get', '/api/admin/orders'],
  ['patch', `/api/admin/orders${id}/status`],
];

describe('admin authorization (enforced on the server)', () => {
  it.each(ADMIN_ROUTES)('%s %s -> 401 when not logged in', async (method, url) => {
    expect((await anon[method](url).send({})).status).toBe(401);
  });

  it.each(ADMIN_ROUTES)('%s %s -> 403 for a normal user (even with a valid body)', async (method, url) => {
    const res = await user[method](url).send(newProduct({ stock: 1, status: 'delivered' }));
    expect(res.status).toBe(403);
  });

  it('a normal user cannot create a product, and nothing is written', async () => {
    await user.post('/api/admin/products').send(newProduct());
    expect(await Product.countDocuments({ name: 'Test Juice' })).toBe(0);
  });

  it('a normal user cannot upload a file, and nothing is saved', async () => {
    const before = fs.existsSync(UPLOAD_PATH) ? fs.readdirSync(UPLOAD_PATH).length : 0;
    const res = await user.post('/api/admin/uploads').attach('image', PNG, 'a.png');
    expect(res.status).toBe(403);
    const after = fs.existsSync(UPLOAD_PATH) ? fs.readdirSync(UPLOAD_PATH).length : 0;
    expect(after).toBe(before);
  });

  it('role is read from the DB: a demoted admin loses access immediately', async () => {
    const temp = await agentFor('admin@blinkopen.test', 'Admin@1234');
    expect((await temp.get('/api/admin/orders')).status).toBe(200);
    await User.updateOne({ email: 'admin@blinkopen.test' }, { role: 'user' });
    expect((await temp.get('/api/admin/orders')).status).toBe(403);
    await User.updateOne({ email: 'admin@blinkopen.test' }, { role: 'admin' });
  });
});

describe('admin products', () => {
  it('create, list (incl. inactive), update, stock, delete', async () => {
    const c = await admin.post('/api/admin/products').send(newProduct({ isActive: false }));
    expect(c.status).toBe(201);
    const pid = c.body.product._id;
    expect(c.body.product.slug).toBe('test-juice-200-ml');
    // hidden from the public API, visible to admin
    expect((await request(app).get(`/api/products/${pid}`)).status).toBe(404);
    expect((await admin.get('/api/admin/products?q=test juice')).body.total).toBe(1);

    const u = await admin.put(`/api/admin/products/${pid}`).send(newProduct({ price: 4000, isActive: true }));
    expect(u.body.product.price).toBe(4000);
    expect((await request(app).get(`/api/products/${pid}`)).status).toBe(200);

    const s = await admin.patch(`/api/admin/products/${pid}/stock`).send({ stock: 3 });
    expect(s.body.product.stock).toBe(3);

    expect((await admin.delete(`/api/admin/products/${pid}`)).status).toBe(200);
    expect((await admin.delete(`/api/admin/products/${pid}`)).status).toBe(404);
  });

  it('validates input: price > mrp, bad types, negative stock, bad ids', async () => {
    const bad = [
      newProduct({ price: 9000 }),
      newProduct({ price: 45.5 }),
      newProduct({ price: '4500' }),
      newProduct({ stock: -1 }),
      newProduct({ name: '' }),
      newProduct({ category: { $ne: null } }),
      newProduct({ category: 'nope' }),
    ];
    for (const b of bad) expect((await admin.post('/api/admin/products').send(b)).status).toBe(400);
    expect((await admin.post('/api/admin/products').send(newProduct({ category: 'aaaaaaaaaaaaaaaaaaaaaaaa' }))).status).toBe(400);
    expect((await admin.patch('/api/admin/products/nope/stock').send({ stock: 1 })).status).toBe(400);
    expect((await admin.patch(`/api/admin/products/${milk.id}/stock`).send({ stock: -5 })).status).toBe(400);
  });

  it('only allows our own image paths (no javascript:/external URLs)', async () => {
    for (const image of ['javascript:alert(1)', 'http://evil.com/x.png', '//evil.com/x.png', '/uploads/../../etc/passwd']) {
      expect((await admin.post('/api/admin/products').send(newProduct({ image }))).status).toBe(400);
    }
    expect((await admin.post('/api/admin/products').send(newProduct({ image: '/uploads/abc-123.png' }))).status).toBe(201);
  });

  it('strips HTML from name/description and ignores extra fields', async () => {
    const res = await admin.post('/api/admin/products').send(
      newProduct({ name: '<img src=x onerror=alert(1)>Test Juice', description: '<script>x()</script>Tasty', _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', slug: 'hijack' })
    );
    expect(res.status).toBe(201);
    expect(res.body.product.name).toBe('Test Juice');
    expect(res.body.product.description).toBe('Tasty');
    expect(res.body.product._id).not.toBe('aaaaaaaaaaaaaaaaaaaaaaaa');
    expect(res.body.product.slug).toBe('test-juice-200-ml');
  });

  it('rejects a duplicate name + weight', async () => {
    await admin.post('/api/admin/products').send(newProduct());
    expect((await admin.post('/api/admin/products').send(newProduct())).status).toBe(409);
  });
});

describe('admin image upload', () => {
  const upload = (buf, name, type) => admin.post('/api/admin/uploads').attach('image', buf, { filename: name, contentType: type });

  it('accepts a real PNG/JPEG, renames it, and serves it', async () => {
    const res = await upload(PNG, '../../evil name.png', 'image/png');
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    expect(res.body.url).not.toContain('evil');
    const file = path.join(UPLOAD_PATH, path.basename(res.body.url));
    expect(fs.existsSync(file)).toBe(true);
    const served = await request(app).get(res.body.url);
    expect(served.status).toBe(200);
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect((await upload(JPEG, 'photo.jpg', 'image/jpeg')).body.url).toMatch(/\.jpg$/);
  });

  it('checks the REAL type: a script disguised as .png / image/png is rejected', async () => {
    const fakes = [
      [Buffer.from('<?php system($_GET["c"]); ?>'), 'shell.png', 'image/png'],
      [Buffer.from('<html><script>alert(1)</script></html>'), 'x.jpg', 'image/jpeg'],
      [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml'],
      [Buffer.from('GIF89a......'), 'x.gif', 'image/gif'],
    ];
    for (const [buf, name, type] of fakes) expect((await upload(buf, name, type)).status).toBe(400);
  });

  it('rejects files over 2MB with 413 and requests with no file with 400', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 10)]);
    expect((await upload(big, 'big.png', 'image/png')).status).toBe(413);
    expect((await admin.post('/api/admin/uploads')).status).toBe(400);
  });

  it('cannot read files outside the uploads folder', async () => {
    expect((await request(app).get('/uploads/../package.json')).status).toBe(404);
    expect((await request(app).get('/uploads/%2e%2e/package.json')).status).not.toBe(200);
  });
});

describe('admin orders', () => {
  const place = async () => {
    await user.put('/api/cart/items').send({ productId: milk.id, qty: 2 });
    return (await user.post('/api/orders').send({ addressId: userAddr, slot: 'express' })).body.order;
  };

  it('lists ALL orders with the customer, and sets a status that sticks', async () => {
    const o = await place();
    const list = await admin.get('/api/admin/orders');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].user.email).toBe('user@blinkopen.test');

    const set = await admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'packing' });
    expect(set.body.order.status).toBe('packing');
    // The clock no longer overrides it, even if the ETA is long past.
    await Order.updateOne({ _id: o._id }, { etaAt: new Date(Date.now() - 3600_000), placedAt: new Date(Date.now() - 7200_000) });
    expect((await user.get(`/api/orders/${o._id}`)).body.order.status).toBe('packing');
  });

  it('rejects unknown statuses', async () => {
    const o = await place();
    for (const status of ['shipped', '', { $ne: 1 }, 5]) {
      expect((await admin.patch(`/api/admin/orders/${o._id}/status`).send({ status })).status).toBe(400);
    }
  });

  it('cancelling returns stock exactly once', async () => {
    const o = await place();
    expect((await Product.findById(milk._id)).stock).toBe(48);
    const [a, b] = await Promise.all([
      admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'cancelled' }),
      admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'cancelled' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect((await Product.findById(milk._id)).stock).toBe(50); // not 52
    expect((await user.get(`/api/orders/${o._id}`)).body.order.status).toBe('cancelled');
    // terminal state
    expect((await admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'packing' })).status).toBe(409);
  });

  it('cannot cancel a delivered order', async () => {
    const o = await place();
    await admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'delivered' });
    expect((await admin.patch(`/api/admin/orders/${o._id}/status`).send({ status: 'cancelled' })).status).toBe(409);
  });
});

describe('text that is empty after sanitizing', () => {
  it('returns 400 (not 500) for a name that is only HTML', async () => {
    const res = await admin.post('/api/admin/products').send(newProduct({ name: '<b></b>' }));
    expect(res.status).toBe(400);
  });
});
