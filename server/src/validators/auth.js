import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt only uses the first 72 BYTES. Letters like "é" or emoji take 2-4 bytes each, so counting
// characters is not enough: two long passwords could silently match. We count bytes instead
// (this also stops giant-password slowdowns).
const MAX_PASSWORD_BYTES = 72;
const withinBcryptLimit = (p) => new TextEncoder().encode(p).length <= MAX_PASSWORD_BYTES;
const TOO_LONG = 'Password is too long (72 bytes max; accented letters and emoji count as 2-4 each)';

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').refine(withinBcryptLimit, TOO_LONG),
});

// Login does NOT enforce min length/format hints: we must not reveal password rules to attackers.
export const loginSchema = z.object({
  email,
  password: z.string().min(1).refine(withinBcryptLimit, TOO_LONG),
});
