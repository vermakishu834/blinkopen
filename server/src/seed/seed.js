// Fills the DB with demo data.  Run:  npm run seed   (inside /server)
// WARNING: wipes products/categories/users/carts/orders/addresses/tokens first.
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { slugify } from '../utils/slugify.js';
import { categories, productsByCategory } from './data.js';
import { resolveAdminPassword } from './safety.js';
import { productImagePath } from './generateImages.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Address from '../models/Address.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import RefreshToken from '../models/RefreshToken.js';

// SAFETY: demo accounts with public passwords must never exist on a real deployment.
if (env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
  console.error('Refusing to seed in production (set ALLOW_SEED=true only for a demo deployment).');
  process.exit(1);
}

export const DEMO_USER = { name: 'Demo User', email: 'user@blinkopen.test', password: 'Demo@1234', role: 'user' };
export const DEMO_ADMIN = { name: 'Demo Admin', email: 'admin@blinkopen.test', password: 'Admin@1234', role: 'admin' }; // local/dev password

const toPaise = (rupees) => Math.round(rupees * 100);

export async function seed() {
  // Local DB: the public demo password. Anything else needs a private SEED_ADMIN_PASSWORD.
  const admin = resolveAdminPassword({ mongoUri: env.MONGO_URI, envPassword: process.env.SEED_ADMIN_PASSWORD });
  await Promise.all(
    [User, Category, Product, Address, Cart, Order, RefreshToken].map((m) => m.deleteMany({}))
  );

  const cats = await Category.insertMany(
    categories.map((c, i) => ({ ...c, image: `/placeholders/${c.slug}.svg`, sortOrder: i }))
  );
  const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));

  const products = [];
  for (const [slug, list] of Object.entries(productsByCategory)) {
    list.forEach(([name, weight, mrp, price], i) => {
      products.push({
        name,
        slug: slugify(`${name} ${weight}`),
        category: catBySlug[slug]._id,
        weight,
        mrp: toPaise(mrp),
        price: toPaise(price),
        stock: 20 + ((i * 7) % 60), // 20..79, deterministic
        image: productImagePath(name), // its own picture (see generateImages.js)
        description: `${name} (${weight}). Demo product for the BlinkOpen portfolio project.`,
        isBestseller: i < 3, // first 3 of each category
      });
    });
  }
  await Product.insertMany(products); // runs schema validation on every product

  const users = await User.insertMany(
    await Promise.all(
      [DEMO_USER, { ...DEMO_ADMIN, password: admin.password }].map(async ({ password, ...u }) => ({
        ...u,
        passwordHash: await bcrypt.hash(password, 12),
      }))
    )
  );
  await Address.create({
    user: users[0]._id, label: 'Home', line1: '12 Demo Street', line2: 'Near Sample Park',
    city: 'Mumbai', pincode: '400001', phone: '9876543210',
  });

  return { categories: cats.length, products: products.length, users: users.length };
}

// Only auto-run when executed directly (so tests can import `seed`).
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1]?.endsWith('seed.js')) {
  // Check BEFORE connecting: a remote database must never get the public admin password.
  try {
    resolveAdminPassword({ mongoUri: env.MONGO_URI, envPassword: process.env.SEED_ADMIN_PASSWORD });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  await mongoose.connect(env.MONGO_URI);
  const result = await seed();
  console.log('Seeded:', result);
  console.log(`Demo user : ${DEMO_USER.email} / ${DEMO_USER.password}`);
  console.log(`Demo admin: ${DEMO_ADMIN.email} / ${process.env.SEED_ADMIN_PASSWORD ? '(the SEED_ADMIN_PASSWORD you set)' : DEMO_ADMIN.password}`);
  await mongoose.disconnect();
}
