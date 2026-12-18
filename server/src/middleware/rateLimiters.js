import { rateLimit } from 'express-rate-limit';

// 5 attempts per 15 minutes per IP. Separate counters for login and signup.
const make = (what) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-7', // sends RateLimit-* headers
    legacyHeaders: false,
    message: { error: `Too many ${what} attempts. Please try again in 15 minutes.` },
  });

// Give each limiter a real name so the security test can recognise it on a route.
const named = (fn, name) => Object.defineProperty(fn, 'name', { value: name });
export const loginLimiter = named(make('login'), 'loginLimiter');
export const signupLimiter = named(make('signup'), 'signupLimiter');
