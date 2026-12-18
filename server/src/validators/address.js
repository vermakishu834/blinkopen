import { z } from 'zod';

// Same shape for create and update. Text is HTML-stripped again by the model setters.
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default('Home'),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).default(''),
  city: z.string().trim().min(2).max(60),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit pincode'),
  phone: z.string().regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit mobile number'),
});

export const idParams = z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id') });
