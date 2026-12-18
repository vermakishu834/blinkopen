import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';

beforeAll(async () => {
  await connectTestDb();
  await seed();
});
afterAll(disconnectTestDb);

describe('categories & products', () => {
  it('lists the 6 categories in order', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.items.map((c) => c.slug)).toEqual([
      'fruits-vegetables', 'dairy-bread', 'snacks', 'beverages', 'household', 'personal-care',
    ]);
  });

  it('paginates products', async () => {
    const p1 = await request(app).get('/api/products?limit=30&page=1');
    expect(p1.body.total).toBe(80);
    expect(p1.body.items).toHaveLength(30);
    expect(p1.body.pages).toBe(3);
    const p3 = await request(app).get('/api/products?limit=30&page=3');
    expect(p3.body.items).toHaveLength(20);
  });

  it('filters by category slug; unknown slug gives an empty list', async () => {
    const res = await request(app).get('/api/products?category=dairy-bread&limit=50');
    expect(res.body.total).toBe(14);
    expect(res.body.items.every((p) => p.category.slug === 'dairy-bread')).toBe(true);
    const none = await request(app).get('/api/products?category=nope');
    expect(none.body.total).toBe(0);
  });

  it('searches case-insensitively by partial name', async () => {
    const res = await request(app).get('/api/products?q=MILK');
    const names = res.body.items.map((p) => p.name);
    expect(names).toContain('Toned Milk');
    expect(names).toContain('Full Cream Milk');
  });

  it('returns discountPercent and price in paise', async () => {
    const res = await request(app).get('/api/products?q=Toned Milk');
    const p = res.body.items[0];
    expect(p.price).toBe(2800);
    expect(p.mrp).toBe(3000);
    expect(p.discountPercent).toBe(7);
  });

  it('hides inactive products everywhere', async () => {
    const hidden = await Product.findOneAndUpdate({ name: 'Banana Robusta' }, { isActive: false });
    expect((await request(app).get('/api/products?q=Banana')).body.total).toBe(0);
    expect((await request(app).get(`/api/products/${hidden._id}`)).status).toBe(404);
    await Product.updateOne({ _id: hidden._id }, { isActive: true });
  });

  it('bestsellers returns only bestsellers', async () => {
    const res = await request(app).get('/api/products/bestsellers?limit=50');
    expect(res.body.items).toHaveLength(18);
    expect(res.body.items.every((p) => p.isBestseller)).toBe(true);
  });

  it('gets one product; bad id is 400, unknown id is 404', async () => {
    const any = await Product.findOne();
    expect((await request(app).get(`/api/products/${any._id}`)).body.product.name).toBe(any.name);
    expect((await request(app).get('/api/products/not-an-id')).status).toBe(400);
    expect((await request(app).get('/api/products/aaaaaaaaaaaaaaaaaaaaaaaa')).status).toBe(404);
  });
});

describe('search is injection-safe', () => {
  it('treats regex characters literally (".*" does NOT match everything)', async () => {
    const res = await request(app).get('/api/products').query({ q: '.*' });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it('does not crash on unbalanced regex characters', async () => {
    for (const q of ['(', '[', '\\', '(a+)+$']) {
      const res = await request(app).get('/api/products').query({ q });
      expect(res.status).toBe(200);
    }
  });

  it('rejects operator objects and arrays in query params', async () => {
    expect((await request(app).get('/api/products?q[$ne]=x')).status).toBe(400);
    expect((await request(app).get('/api/products?q=a&q=b')).status).toBe(400);
    expect((await request(app).get('/api/products?category[$gt]=')).status).toBe(400);
  });

  it('caps page size and search length', async () => {
    expect((await request(app).get('/api/products?limit=1000')).status).toBe(400);
    expect((await request(app).get('/api/products').query({ q: 'a'.repeat(51) })).status).toBe(400);
  });
});

describe('delivery check', () => {
  it('returns minutes for a valid pincode, deterministically', async () => {
    const a = await request(app).get('/api/delivery/check?pincode=400001');
    expect(a.body).toEqual({ pincode: '400001', serviceable: true, minutes: 13 });
    const b = await request(app).get('/api/delivery/check?pincode=400001');
    expect(b.body).toEqual(a.body);
  });
  it('says not serviceable for 9xxxxx and rejects bad input', async () => {
    expect((await request(app).get('/api/delivery/check?pincode=900001')).body.serviceable).toBe(false);
    expect((await request(app).get('/api/delivery/check?pincode=12ab')).status).toBe(400);
    expect((await request(app).get('/api/delivery/check')).status).toBe(400);
  });
});
