import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { AppError } from '../utils/AppError.js';
import { hashToken } from '../utils/tokens.js';
import { logSecurity, emailId } from '../utils/logger.js';
import {
  hashPassword, verifyPassword, startSession, clearSessionCookies,
} from '../services/authService.js';

// Two browser tabs can refresh at the same moment with the same token. The second one arrives a
// split second after the first rotated it. That is a harmless race, not theft, so within this
// window we answer "ok" WITHOUT sending new cookies (the browser already has fresh ones from
// the first request, because tabs share cookies). An attacker replaying a stolen token in this
// window gets nothing. After the window, reuse = theft.
const ROTATION_GRACE_MS = 10_000;

// One message for BOTH wrong email and wrong password.
const BAD_LOGIN = 'Invalid email or password';

export async function signup(req, res) {
  const { name, email, password } = req.body; // already cleaned by zod
  if (await User.exists({ email })) throw new AppError(409, 'Email is already registered');
  let user;
  try {
    // role is NOT taken from the request: new accounts are always "user".
    user = await User.create({ name, email, passwordHash: await hashPassword(password) });
  } catch (err) {
    if (err.code === 11000) throw new AppError(409, 'Email is already registered'); // race
    throw err;
  }
  await startSession(res, user._id);
  logSecurity('auth.signup', { userId: String(user._id), ip: req.ip });
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) {
    logSecurity('auth.login.failure', { emailId: emailId(email), ip: req.ip });
    throw new AppError(401, BAD_LOGIN);
  }
  await startSession(res, user._id);
  logSecurity('auth.login.success', { userId: String(user._id), ip: req.ip });
  res.json({ user });
}

// Refresh-token ROTATION: each refresh token works once, then is replaced.
export async function refresh(req, res) {
  const raw = req.cookies?.refresh_token;
  if (!raw || typeof raw !== 'string') throw new AppError(401, 'Please log in');
  const record = await RefreshToken.findOne({ tokenHash: hashToken(raw) });

  if (!record || record.expiresAt < new Date()) {
    clearSessionCookies(res);
    throw new AppError(401, 'Please log in');
  }
  if (record.revokedAt) {
    if (record.rotatedAt && Date.now() - record.rotatedAt.getTime() <= ROTATION_GRACE_MS) {
      return res.json({ ok: true, graceful: true });
    }
    // An already-used token came back: it was probably stolen. Kill ALL this user's sessions.
    logSecurity('auth.refresh.reuse_detected', { userId: String(record.user), ip: req.ip });
    await RefreshToken.updateMany(
      { user: record.user, revokedAt: null },
      { revokedAt: new Date() }
    );
    clearSessionCookies(res);
    throw new AppError(401, 'Please log in');
  }
  // Atomically revoke (so two parallel requests can't both use it), then issue a new pair.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: record._id, revokedAt: null },
    { revokedAt: new Date(), rotatedAt: new Date() }
  );
  if (!claimed) {
    // Lost a same-millisecond race against another tab: if that tab rotated it, all is well.
    const fresh = await RefreshToken.findById(record._id);
    if (fresh?.rotatedAt) return res.json({ ok: true, graceful: true });
    throw new AppError(401, 'Please log in');
  }
  await startSession(res, record.user);
  res.json({ ok: true });
}

// Works even if the access token has expired: it only needs the refresh cookie.
export async function logout(req, res) {
  const raw = req.cookies?.refresh_token;
  if (typeof raw === 'string') {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(raw), revokedAt: null },
      { revokedAt: new Date() }
    );
  }
  clearSessionCookies(res);
  res.json({ ok: true });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id); // id from the verified token only
  res.json({ user });
}
