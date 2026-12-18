import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Category from '../src/models/Category.js';
import { UPLOAD_PATH } from '../src/config/paths.js';
import { removeImageIfUnused } from '../src/services/uploads.js';
import { seed } from '../src/seed/seed.js';
import { connectTestDb, disconnectTestDb, freshIp } from './helpers/db.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let admin, cat;
const onDisk = (url) => fs.existsSync(path.join(UPLOAD_PATH, path.basename(url)));

beforeAll(async () => {
  await connectTestDb();
  await seed();
  admin = request.agent(app);
  await admin.post('/api/auth/login').set('X-Forwarded-For', freshIp()).send({ email: 'admin@blinkopen.test', password: 'Admin@1234' });
  cat = String((await Category.findOne())._id);
});
afterAll(async () => { fs.rmSync(UPLOAD_PATH, { recursive: true, force: true }); await disconnectTestDb(); });

const upload = async () =>
  (await admin.post('/api/admin/uploads').attach('image', PNG, { filename: 'p.png', contentType: 'image/png' })).body.url;
const body = (name, image) => ({ name, category: cat, weight: '1 kg', mrp: 100, price: 90, stock: 5, image });
const create = async (name, image) => (await admin.post('/api/admin/products').send(body(name, image))).body.product;

describe('L-8: uploaded images do not pile up', () => {
  it('deleting a product removes its image file', async () => {
    const url = await upload();
    const p = await create('Cleanup A', url);
    expect(onDisk(url)).toBe(true);
    await admin.delete(`/api/admin/products/${p._id}`);
    expect(onDisk(url)).toBe(false);
  });

  it('replacing the image removes the OLD file and keeps the NEW one', async () => {
    const oldUrl = await upload();
    const newUrl = await upload();
    const p = await create('Cleanup B', oldUrl);
    await admin.put(`/api/admin/products/${p._id}`).send(body('Cleanup B', newUrl));
    expect(onDisk(oldUrl)).toBe(false);
    expect(onDisk(newUrl)).toBe(true);
  });

  it('an image shared by two products is kept until the last one is gone', async () => {
    const url = await upload();
    const a = await create('Cleanup C1', url);
    const b = await create('Cleanup C2', url);
    await admin.delete(`/api/admin/products/${a._id}`);
    expect(onDisk(url)).toBe(true);
    await admin.delete(`/api/admin/products/${b._id}`);
    expect(onDisk(url)).toBe(false);
  });

  it('saving a product without changing its image leaves the file alone', async () => {
    const url = await upload();
    const p = await create('Cleanup D', url);
    await admin.put(`/api/admin/products/${p._id}`).send(body('Cleanup D', url));
    expect(onDisk(url)).toBe(true);
  });

  it('deleting a product whose file is already missing still succeeds', async () => {
    const url = await upload();
    const p = await create('Cleanup E', url);
    fs.unlinkSync(path.join(UPLOAD_PATH, path.basename(url)));
    expect((await admin.delete(`/api/admin/products/${p._id}`)).status).toBe(200);
  });

  it('only ever deletes files we created: placeholders and odd paths are never touched', async () => {
    const outside = path.join(UPLOAD_PATH, '..', 'must-survive.txt');
    fs.mkdirSync(UPLOAD_PATH, { recursive: true });
    fs.writeFileSync(outside, 'keep me');
    for (const bad of ['/placeholders/snacks.svg', '', null, undefined, 42, '/uploads/../must-survive.txt',
      '/uploads/not-a-uuid.png', '/uploads/%2e%2e/x.png', 'http://evil.com/a.png', '/uploads/11111111-1111-1111-1111-111111111111.exe']) {
      expect(await removeImageIfUnused(bad)).toBe(false);
    }
    expect(fs.existsSync(outside)).toBe(true);
    fs.rmSync(outside);
    expect(await Product.countDocuments({ image: '/placeholders/snacks.svg' })).toBeGreaterThan(0); // seed images untouched
  });
});
