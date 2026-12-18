import { z } from 'zod';
import { MAX_QTY_PER_ITEM } from '../config/constants.js';

// z.number() (not coerce): "2" or 2.5 or null are all rejected. 0 means "remove".
// There is deliberately NO price field: if the client sends one, zod drops it.
export const setItemSchema = z.object({
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid product id'),
  qty: z.number().int().min(0).max(MAX_QTY_PER_ITEM),
});
