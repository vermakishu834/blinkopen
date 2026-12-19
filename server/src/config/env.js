// Loads and VALIDATES environment variables once, at startup.
// If something is missing or unsafe the app refuses to start ("fail fast"),
// instead of running insecurely.
import 'dotenv/config';
import { z } from 'zod';

// Values that look like copy-pasted placeholders (e.g. from .env.example).
const PLACEHOLDER = /dummy|change-?me|example|secret123|password|your-?secret/i;

const schema = z
  .object({
    // FAIL SAFE: if NODE_ENV is forgotten on the server, we behave like production
    // (no stack traces, Secure cookies). Local development sets "development" in .env.
    NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
    // CORS compares origins EXACTLY, so "https://x.app/" would never match "https://x.app".
    CLIENT_URL: z.string().url().transform((u) => u.replace(/\/+$/, '')),
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'must be at least 32 characters'),
    UPLOAD_DIR: z.string().default('uploads'), // relative to the server folder, or absolute
    // How many reverse proxies sit in front of this server (so req.ip is the REAL client).
    // Vercel = 1. See SECURITY.md.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
    // Max API requests per IP per 15 minutes (a general flood guard). 600 leaves room for the
    // tracking page, which re-checks the order every 5s (about 180 requests per tab per 15 min).
    RATE_LIMIT_GLOBAL: z.coerce.number().int().min(10).max(1_000_000).default(600),
    // Where login/signup/refresh counters live. Use "mongo" when several copies of the app run (Vercel).
    RATE_LIMIT_STORE: z.enum(['memory', 'mongo']).default('memory'),
  })
  .superRefine((v, ctx) => {
    const bad = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });

    if (v.JWT_ACCESS_SECRET === v.JWT_REFRESH_SECRET) {
      bad('JWT_REFRESH_SECRET', 'must be different from JWT_ACCESS_SECRET');
    }
    if (v.NODE_ENV === 'production') {
      for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
        if (v[key].length < 48) bad(key, 'must be at least 48 characters in production');
        if (PLACEHOLDER.test(v[key])) bad(key, 'looks like a placeholder. Generate a random secret');
      }
      const url = new URL(v.CLIENT_URL);
      const local = ['localhost', '127.0.0.1'].includes(url.hostname);
      if (url.protocol !== 'https:' && !local) bad('CLIENT_URL', 'must use https:// in production');
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(` - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
