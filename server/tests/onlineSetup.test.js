import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { buildMongoUri, hasRealData, loadOrCreateSecrets, writeSecretsFile } from '../src/seed/onlineSetup.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './helpers/db.js';
import { loadEnv } from './helpers/runEnv.js';

const HOST = 'cluster0.abc12.mongodb.net';

describe('buildMongoUri', () => {
  it('adds the database name and default options', () => {
    expect(buildMongoUri(`  mongodb+srv://app:pw1@${HOST}/ `).uri).toBe(`mongodb+srv://app:pw1@${HOST}/blinkopen?retryWrites=true&w=majority`);
    expect(buildMongoUri(`mongodb+srv://app:pw1@${HOST}/?appName=Cluster0`).uri).toBe(`mongodb+srv://app:pw1@${HOST}/blinkopen?appName=Cluster0`);
  });
  it('asks for the password when Atlas left a blank, and encodes symbols', () => {
    const raw = `mongodb+srv://app:<db_password>@${HOST}/?appName=x`;
    expect(buildMongoUri(raw)).toEqual({ needsPassword: true });
    expect(buildMongoUri(raw, 'p@ss/1').uri).toBe(`mongodb+srv://app:p%40ss%2F1@${HOST}/blinkopen?appName=x`);
  });
  it('accepts the MONGODB_URI=...YOURPASSWORD.../myapp form and always uses our own database name', () => {
    const raw = `MONGODB_URI=mongodb+srv://app:YOURPASSWORD@${HOST}/myapp?retryWrites=true&w=majority`;
    expect(buildMongoUri(raw)).toEqual({ needsPassword: true });
    expect(buildMongoUri(raw, ' pw1 ').uri).toBe(`mongodb+srv://app:pw1@${HOST}/blinkopen?retryWrites=true&w=majority`);
    expect(() => buildMongoUri(raw, raw)).toThrow(/not the password/);
  });
  it('rejects anything that is not Atlas, without repeating it in the error', () => {
    for (const bad of ['', undefined, 'hello', 'mongodb://127.0.0.1/x', 'mongodb+srv://a:SECRET@evil.com/x', `mongodb+srv://${HOST}/`]) {
      expect(() => buildMongoUri(bad)).toThrow(/not an Atlas/);
    }
    try { buildMongoUri('mongodb+srv://a:SECRET@evil.com/x'); } catch (e) { expect(e.message).not.toContain('SECRET'); }
  });
});

describe('secrets file for Render', () => {
  const file = path.join(os.tmpdir(), `render-env-${process.pid}`);
  afterAll(() => fs.rmSync(file, { force: true }));
  it('creates strong secrets that pass the production checks, and reuses them on a second run', () => {
    const s = loadOrCreateSecrets(file);
    expect(s.ADMIN_PASSWORD.length).toBeGreaterThanOrEqual(12);
    writeSecretsFile(file, `mongodb+srv://a:b@${HOST}/blinkopen`, s);
    expect(loadOrCreateSecrets(file)).toEqual(s);
    expect(loadEnv({ NODE_ENV: 'production', CLIENT_URL: 'https://blinkopen.vercel.app', MONGO_URI: 'mongodb://x/y', ...s }).code).toBe(0);
  });
});

describe('hasRealData (protects a live database from being wiped by accident)', () => {
  beforeAll(connectTestDb);
  beforeEach(clearTestDb);
  afterAll(disconnectTestDb);
  it('is false for an empty or demo-only database, true with a customer or an order', async () => {
    const { db } = mongoose.connection;
    expect(await hasRealData(db)).toBe(false);
    await db.collection('users').insertOne({ email: 'user@blinkopen.test' });
    expect(await hasRealData(db)).toBe(false);
    await db.collection('users').insertOne({ email: 'someone@mail.com' });
    expect(await hasRealData(db)).toBe(true);
    await db.collection('users').deleteMany({});
    await db.collection('orders').insertOne({ total: 1 });
    expect(await hasRealData(db)).toBe(true);
  });
});
