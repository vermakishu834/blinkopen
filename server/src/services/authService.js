import bcrypt from 'bcryptjs';
import RefreshToken from '../models/RefreshToken.js';
import { signAccessToken, newRefreshToken, hashToken, REFRESH_TTL_MS } from '../utils/tokens.js';
import { ACCESS_COOKIE, REFRESH_COOKIE, cookieBase } from '../config/cookies.js';

export const BCRYPT_COST = 12;
export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_COST);

// Used when the email doesn't exist, so "wrong email" takes as long as "wrong password"
// (otherwise response TIME would reveal which emails are registered).
let dummyHash;
export const verifyPassword = async (plain, hash) => {
  if (!hash) {
    dummyHash ??= await bcrypt.hash('not-a-real-password', BCRYPT_COST);
    await bcrypt.compare(plain, dummyHash);
    return false;
  }
  return bcrypt.compare(plain, hash);
};


// Creates a new session: DB record for the refresh token + both cookies.
export async function startSession(res, userId) {
  const refresh = newRefreshToken();
  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(refresh),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  res.cookie('access_token', signAccessToken(userId), ACCESS_COOKIE);
  res.cookie('refresh_token', refresh, REFRESH_COOKIE);
}

export function clearSessionCookies(res) {
  res.clearCookie('access_token', { ...cookieBase, path: '/' });
  res.clearCookie('refresh_token', { ...cookieBase, path: '/api/auth' });
}
