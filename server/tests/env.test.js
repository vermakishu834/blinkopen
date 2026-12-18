import { describe, it, expect } from 'vitest';
import { loadEnv, goodEnv, strongSecret } from './helpers/runEnv.js';

describe('M-1: fail-safe default environment', () => {
  it('assumes PRODUCTION when NODE_ENV is not set', () => {
    const { NODE_ENV, ...rest } = goodEnv(); // remove NODE_ENV
    const r = loadEnv(rest);
    expect(r.code).toBe(0);
    expect(r.json.env.NODE_ENV).toBe('production');
    expect(r.json.isProd).toBe(true);
  });
  it('development still works when asked for explicitly', () => {
    const r = loadEnv(goodEnv({ NODE_ENV: 'development', CLIENT_URL: 'http://localhost:5173',
      JWT_ACCESS_SECRET: 'dummy-access-secret-change-me-at-least-32-chars',
      JWT_REFRESH_SECRET: 'dummy-refresh-secret-change-me-at-least-32-chars' }));
    expect(r.code).toBe(0);
    expect(r.json.isProd).toBe(false);
  });
});

describe('M-2: weak or duplicate secrets are refused', () => {
  const refuses = (over, text) => {
    const r = loadEnv(goodEnv(over));
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(text);
  };
  it('accepts a good production config (control)', () => {
    expect(loadEnv(goodEnv()).code).toBe(0);
  });
  it('rejects the placeholder secrets from .env.example in production', () => {
    refuses({ JWT_ACCESS_SECRET: 'dummy-access-secret-change-me-at-least-32-chars-and-more-x' }, 'placeholder');
  });
  it('rejects secrets shorter than 48 characters in production', () => {
    refuses({ JWT_ACCESS_SECRET: 'a'.repeat(40) }, 'at least 48');
  });
  it('rejects identical access and refresh secrets (in every environment)', () => {
    const s = strongSecret();
    refuses({ JWT_ACCESS_SECRET: s, JWT_REFRESH_SECRET: s }, 'must be different');
    const dev = loadEnv(goodEnv({ NODE_ENV: 'development', JWT_ACCESS_SECRET: s, JWT_REFRESH_SECRET: s }));
    expect(dev.code).toBe(1);
  });
  it('rejects a non-https CLIENT_URL in production (but allows localhost)', () => {
    refuses({ CLIENT_URL: 'http://shop.example.org' }, 'https');
    expect(loadEnv(goodEnv({ CLIENT_URL: 'http://localhost:4173' })).code).toBe(0);
  });
  it('rejects missing required variables', () => {
    const { MONGO_URI, ...rest } = goodEnv();
    const r = loadEnv(rest);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('MONGO_URI');
  });
});
