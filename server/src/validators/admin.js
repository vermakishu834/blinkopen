import { z } from 'zod';
import { ORDER_STATUSES } from '../models/Order.js';
import { cleanText } from '../utils/sanitize.js';

// Text from admins is HTML-stripped HERE (before anything else uses it, e.g. the slug),
// then length-checked, so "<b></b>" (empty after cleaning) is rejected with a 400.
const text = (min, max) =>
  z.string().trim().transform(cleanText).pipe(z.string().min(min).max(max));

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const paise = z.number().int().min(1).max(10_000_000); // up to ₹1,00,000

// Images must be OUR files (uploads or built-in placeholders). This blocks
// "javascript:..." URLs and external tracking images.
const imagePath = z
  .string()
  .regex(/^\/(uploads|placeholders)\/[A-Za-z0-9._-]+$/, 'Image must come from the upload endpoint')
  .or(z.literal(''));

// Full product body, used for both create (POST) and update (PUT).
// Unknown keys (like _id, slug, createdAt) are dropped by zod.
export const productSchema = z
  .object({
    name: text(2, 100),
    category: objectId,
    weight: text(1, 30),
    mrp: paise,
    price: paise,
    stock: z.number().int().min(0).max(100_000),
    image: imagePath.default(''),
    description: text(0, 500).default(''),
    isActive: z.boolean().default(true),
    isBestseller: z.boolean().default(false),
  })
  .refine((p) => p.price <= p.mrp, { message: 'Price cannot be higher than MRP', path: ['price'] });

export const stockSchema = z.object({ stock: z.number().int().min(0).max(100_000) });

export const adminProductsQuery = z.object({
  q: z.string().trim().min(1).max(50).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Same shape: optional search text + paging.
export const adminUsersQuery = adminProductsQuery;

export const adminOrdersQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const orderStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) });
export const idParams = z.object({ id: objectId });
