// Security event log: ONE JSON line per event on stdout (Render/Vercel show it in their log viewer).
// It answers "who did what, from where, when?" after an incident.
// Rules: never log passwords, tokens, cookies or hashes; log emails only as a short fingerprint.
import crypto from 'node:crypto';
import { env } from '../config/env.js';

let sink = env.NODE_ENV === 'test' ? () => {} : (line) => process.stdout.write(`${line}\n`);
export const setLogSink = (fn) => { sink = fn; }; // used by tests

// Any field whose NAME looks sensitive is dropped, even if a developer passes it by mistake.
const SENSITIVE = /pass|token|secret|cookie|authorization|hash|card|cvv/i;
export function cleanFields(data) {
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE.test(key)) continue;
    out[key] = typeof value === 'string' ? value.slice(0, 200) : value; // cap length (log forging)
  }
  return out;
}

export function logSecurity(event, data = {}) {
  // JSON.stringify escapes newlines, so a user cannot forge extra log lines.
  sink(JSON.stringify({ ts: new Date().toISOString(), level: 'security', event, ...cleanFields(data) }));
}

// Same email -> same short id, so repeated attacks on one account are visible without storing the email.
export const emailId = (email) =>
  crypto.createHash('sha256').update(String(email).toLowerCase()).digest('hex').slice(0, 12);

// Every admin WRITE goes through this, recording which admin did it.
export const audit = (req, action, details = {}) =>
  logSecurity(`admin.${action}`, { adminId: String(req.user.id), ip: req.ip, ...details });
