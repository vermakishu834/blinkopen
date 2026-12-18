import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt only uses the first 72 bytes, so we cap at 72 (also stops giant-password DoS).
export const signupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

// Login does NOT enforce min length/format hints: we must not reveal password rules to attackers.
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
});
