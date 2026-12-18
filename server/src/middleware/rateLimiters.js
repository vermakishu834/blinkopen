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

export const loginLimiter = make('login');
export const signupLimiter = make('signup');
