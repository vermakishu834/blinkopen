// Cookie settings for the login tokens, in one tiny module (easy to test in production mode).
import { isProd } from './env.js';
import { ACCESS_TTL_S, REFRESH_TTL_MS } from '../utils/tokens.js';

const base = {
  httpOnly: true, // JavaScript cannot read it (blocks token theft via XSS)
  sameSite: 'strict', // never sent on cross-site requests (blocks CSRF)
  secure: isProd, // HTTPS only in production
};

export const cookieBase = base;
export const ACCESS_COOKIE = { ...base, path: '/', maxAge: ACCESS_TTL_S * 1000 };
// The refresh cookie is only ever sent to /api/auth/*, not to every request.
export const REFRESH_COOKIE = { ...base, path: '/api/auth', maxAge: REFRESH_TTL_MS };
