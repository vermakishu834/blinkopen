import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import Address from '../src/models/Address.js';
import Cart from '../src/models/Cart.js';
import { cleanText } from '../src/utils/sanitize.js';
import { slugify } from '../src/utils/slugify.js';
import { categories, productsByCategory } from '../src/seed/data.js';

const oid = () => new mongoose.Types.ObjectId();
const baseProduct = () => ({
  name: 'Test', slug: 'test', category: oid(), weight: '1 kg', mrp: 1000, price: 800, stock: 5,
});

describe('models', () => {
  it('accepts a valid product and derives the discount', () => {
    const p = new Product(baseProduct());
    expect(p.validateSync()).toBeUndefined();
    expect(p.discountPercent).toBe(20);
  });

  it('rejects price above MRP, negative stock and fractional paise', async () => {
    await expect(new Product({ ...baseProduct(), price: 2000 }).validate()).rejects.toThrow(/price/);
    expect(new Product({ ...baseProduct(), stock: -1 }).validateSync().errors.stock).toBeDefined();
    expect(new Product({ ...baseProduct(), price: 10.5 }).validateSync().errors.price).toBeDefined();
  });

  it('strips HTML/XSS from stored text', () => {
    expect(cleanText('<script>alert(1)</script>Hello')).toBe('Hello');
    expect(cleanText('<img src=x onerror=alert(1)>Fresh')).toBe('Fresh');
    expect(cleanText('Fruits & Veg')).toBe('Fruits & Veg');
    const p = new Product({ ...baseProduct(), description: '<b onclick="x()">Nice</b>' });
    expect(p.description).toBe('Nice');
  });

  it('strict schema drops unknown fields (e.g. role injection via mass assignment)', () => {
    const u = new User({ name: 'A', email: 'A@X.com', passwordHash: 'h', isAdmin: true });
    expect(u.isAdmin).toBeUndefined();
    expect(u.role).toBe('user'); // default, not attacker-controlled
    expect(u.email).toBe('a@x.com');
  });

  it('never serialises the password hash', () => {
    const u = new User({ name: 'A', email: 'a@x.com', passwordHash: 'secret' });
    expect(JSON.stringify(u)).not.toContain('secret');
  });

  it('validates Indian pincode and phone', () => {
    const ok = { user: oid(), line1: 'x', city: 'y', pincode: '400001', phone: '9876543210' };
    expect(new Address(ok).validateSync()).toBeUndefined();
    expect(new Address({ ...ok, pincode: '12' }).validateSync().errors.pincode).toBeDefined();
    expect(new Address({ ...ok, phone: '123' }).validateSync().errors.phone).toBeDefined();
  });

  it('limits cart quantity per item', () => {
    const item = (qty) => ({ user: oid(), items: [{ product: oid(), qty }] });
    expect(new Cart(item(2)).validateSync()).toBeUndefined();
    expect(new Cart(item(0)).validateSync()).toBeDefined();
    expect(new Cart(item(11)).validateSync()).toBeDefined();
    expect(new Cart(item(1.5)).validateSync()).toBeDefined();
  });
});

describe('seed data', () => {
  const all = Object.entries(productsByCategory).flatMap(([cat, list]) =>
    list.map(([name, weight, mrp, price]) => ({ cat, name, weight, mrp, price }))
  );

  it('has 80 products across all 6 categories', () => {
    expect(all).toHaveLength(80);
    expect(Object.keys(productsByCategory).sort()).toEqual(categories.map((c) => c.slug).sort());
  });

  it('has unique slugs and sane prices', () => {
    const slugs = all.map((p) => slugify(`${p.name} ${p.weight}`));
    expect(new Set(slugs).size).toBe(80);
    for (const p of all) expect(p.price).toBeLessThanOrEqual(p.mrp);
  });
});
