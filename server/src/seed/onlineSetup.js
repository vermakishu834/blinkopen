// Helpers for `npm run setup:online` (scripts/setup-online.js): prepares a brand-new online database
// and the server secrets. Nothing here ever PRINTS a secret.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { parse } from 'dotenv';

const DB_NAME = 'blinkopen';

// Turns the string Atlas gives you (often with <db_password> and no database name) into a usable one.
// Returns { uri } or { needsPassword: true }; throws a friendly error for anything else.
export function buildMongoUri(raw, password) {
  const text = String(raw ?? '').trim()
    .replace(/^[A-Z_]+\s*=\s*/i, '') // Atlas sometimes copies it as MONGODB_URI=...
    .replace(/^["']|["']$/g, '');
  const m = text.match(/^mongodb\+srv:\/\/([^:@/]+):(.*)@([a-z0-9.-]+\.mongodb\.net)(?:\/[^?]*)?(?:\?(.*))?$/i);
  if (!m) throw new Error('That is not an Atlas connection string. It must start with mongodb+srv:// and contain .mongodb.net');
  const [, user, givenPw, host, query] = m;
  let pw = givenPw;
  if (pw === '' || /^(<.*>|your_?password)$/i.test(pw)) {
    if (!password) return { needsPassword: true };
    if (/mongodb(\+srv)?:|\s/i.test(password.trim())) throw new Error('That was not the password. Paste only the password itself.');
    pw = encodeURIComponent(password.trim()); // symbols like @ : / would otherwise break the address
  }
  return { uri: `mongodb+srv://${user}:${pw}@${host}/${DB_NAME}?${query || 'retryWrites=true&w=majority'}` };
}

// Reuse earlier secrets when the script is run twice (the live site may already be using them).
export function loadOrCreateSecrets(file) {
  const old = fs.existsSync(file) ? parse(fs.readFileSync(file)) : {};
  return {
    JWT_ACCESS_SECRET: old.JWT_ACCESS_SECRET || crypto.randomBytes(48).toString('hex'),
    JWT_REFRESH_SECRET: old.JWT_REFRESH_SECRET || crypto.randomBytes(48).toString('hex'),
    ADMIN_PASSWORD: old.ADMIN_PASSWORD || crypto.randomBytes(15).toString('base64url'),
  };
}

export function writeSecretsFile(file, uri, s) {
  fs.writeFileSync(file, `# PRIVATE. Never share this file, paste it in a chat, or commit it (git ignores it).
# --- Server secrets (for the hosting environment variables) ---
MONGO_URI=${uri}
JWT_ACCESS_SECRET=${s.JWT_ACCESS_SECRET}
JWT_REFRESH_SECRET=${s.JWT_REFRESH_SECRET}

# --- For you only (do NOT put this on the server): admin login on the live site ---
# Email: admin@blinkopen.test
ADMIN_PASSWORD=${s.ADMIN_PASSWORD}
`, { mode: 0o600 });
}

// Seeding wipes everything, so find out first whether someone has been using this database.
export async function hasRealData(db) {
  const orders = await db.collection('orders').countDocuments({}, { limit: 1 });
  const people = await db.collection('users').countDocuments({ email: { $not: /@blinkopen\.test$/ } }, { limit: 1 });
  return orders + people > 0;
}
