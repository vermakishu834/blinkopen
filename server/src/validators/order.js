import { z } from 'zod';
import { SLOTS } from '../config/constants.js';

// Checkout takes ONLY an address id and a slot id. No items, no prices, no totals:
// the server uses the user's saved cart and database prices.
export const checkoutSchema = z.object({
  addressId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid address id'),
  slot: z.enum(Object.keys(SLOTS)),
});
