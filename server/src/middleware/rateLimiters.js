import { rateLimit } from 'express-rate-limit';
import { logSecurity } from '../utils/logger.js';

const FIFTEEN_MIN = 15 * 60 * 1000;

// Builds a limiter with a real function name (so tests can see which routes use it).
export function makeLimiter({ name, limit, windowMs = FIFTEEN_MIN, message, keyGenerator, skipSuccessfulRequests = false }) {
  const limiter = rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7', // sends RateLimit-* headers
    legacyHeaders: false,
    skipSuccessfulRequests,
    ...(keyGenerator && { keyGenerator }),
    message: { error: message },
    // Record every blocked request (an attack in progress shows up as a burst of these).
    handler: (req, res, _next, options) => {
      logSecurity('ratelimit.exceeded', { limiter: name, ip: req.ip, method: req.method, path: req.originalUrl.split('?')[0] });
      res.status(options.statusCode).json({ error: message });
    },
  });
  return Object.defineProperty(limiter, 'name', { value: name });
}

const tooMany = (what) => `Too many ${what} attempts. Please try again in 15 minutes.`;

// 5 attempts per 15 minutes per IP. Separate counters for login and signup.
export const loginLimiter = makeLimiter({ name: 'loginLimiter', limit: 5, message: tooMany('login') });
export const signupLimiter = makeLimiter({ name: 'signupLimiter', limit: 5, message: tooMany('signup') });

// ALSO limit FAILED logins per email (across all IPs): stops an attacker who spreads a
// brute-force over many IPs. Only failures count, so the owner's own logins never use it up.
// Runs AFTER zod, so the email is already a clean, lower-cased string.
export const loginEmailLimiter = makeLimiter({
  name: 'loginEmailLimiter',
  limit: 10,
  message: tooMany('login'),
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `email:${req.body.email}`,
});

// M-3: a general flood guard for the whole API, plus a tighter one for token refresh/logout.
// (Each refresh costs database work, and normal users only refresh about every 15 minutes.)
export const globalLimiter = (limit) =>
  makeLimiter({ name: 'globalLimiter', limit, message: 'Too many requests. Please slow down.' });
export const refreshLimiter = makeLimiter({
  name: 'refreshLimiter', limit: 30, message: 'Too many requests. Please slow down.',
});
