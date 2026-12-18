import { describe, it, expect } from 'vitest';
import { resolveAdminPassword, isLocalMongoUri } from '../src/seed/safety.js';
import { loadEnv, goodEnv } from './helpers/runEnv.js';

const ATLAS = 'mongodb+srv://user:pw@cluster0.abcde.mongodb.net/blinkopen';

describe('seeding never publishes an admin password on a real database', () => {
  it('recognises local databases', () => {
    for (const u of ['mongodb://127.0.0.1:27017/x', 'mongodb://localhost/x', 'mongodb://localhost:27018/x', 'mongodb://[::1]:27017/x']) {
      expect(isLocalMongoUri(u)).toBe(true);
    }
    for (const u of [ATLAS, 'mongodb://db.example.com:27017/x', 'mongodb://127.0.0.1.evil.com/x', 'mongodb://user@localhost.evil.com/x', '', undefined]) {
      expect(isLocalMongoUri(u)).toBe(false);
    }
  });
  it('local database: the public demo password is allowed (and flagged public)', () => {
    expect(resolveAdminPassword({ mongoUri: 'mongodb://127.0.0.1:27017/x' })).toEqual({ password: 'Admin@1234', isPublic: true });
  });
  it('Atlas / remote database: REFUSES without a private password', () => {
    expect(() => resolveAdminPassword({ mongoUri: ATLAS })).toThrow(/Refusing to seed a non-local database/);
  });
  it('remote database + private password: allowed and not public', () => {
    expect(resolveAdminPassword({ mongoUri: ATLAS, envPassword: 'a-long-private-pass-123' }))
      .toEqual({ password: 'a-long-private-pass-123', isPublic: false });
  });
  it('rejects short or public passwords even when provided', () => {
    expect(() => resolveAdminPassword({ mongoUri: ATLAS, envPassword: 'short' })).toThrow(/12 characters/);
    expect(() => resolveAdminPassword({ mongoUri: ATLAS, envPassword: 'Admin@1234' })).toThrow();
  });
});

describe('CLIENT_URL is normalised (CORS compares origins exactly)', () => {
  it('strips trailing slashes', () => {
    expect(loadEnv(goodEnv({ CLIENT_URL: 'https://shop.example.org/' })).json.env.CLIENT_URL).toBe('https://shop.example.org');
    expect(loadEnv(goodEnv({ CLIENT_URL: 'https://shop.example.org///' })).json.env.CLIENT_URL).toBe('https://shop.example.org');
  });
});
