import { z } from 'zod';

export const listProductsQuery = z.object({
  category: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,60}$/).optional(), // category slug
  q: z.string().trim().min(1).max(50).optional(), // search text
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const bestsellersQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const idParam = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id'), // a Mongo ObjectId
});

export const pincodeQuery = z.object({
  pincode: z.string().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit pincode'),
});
