import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const ACCESS_TTL_S = 15 * 60; // 15 minutes
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Access token = short-lived JWT holding only the user id. The ROLE is NOT in it:
// we read the role from the DB on each request, so demoting an admin takes effect at once.
export const signAccessToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TTL_S,
  });

// `algorithms` is pinned so an attacker can't send a token claiming alg "none".
export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });

// Refresh token = long random string (not a JWT). Unguessable, and revocable via the DB.
export const newRefreshToken = () => crypto.randomBytes(48).toString('base64url');

// Keyed hash (HMAC) so a stolen DB alone can't be used to forge/verify tokens.
export const hashToken = (token) =>
  crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
