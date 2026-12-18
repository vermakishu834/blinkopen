// Loads src/config/env.js in a CLEAN child process with exactly the variables we give it,
// so we can test startup behaviour (defaults, refusing weak secrets) for real.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const MANAGED = ['NODE_ENV', 'PORT', 'MONGO_URI', 'CLIENT_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET',
  'UPLOAD_DIR', 'TRUST_PROXY', 'RATE_LIMIT_GLOBAL'];

export const strongSecret = () => crypto.randomBytes(48).toString('hex'); // 96 chars

export const goodEnv = (over = {}) => ({
  NODE_ENV: 'production',
  MONGO_URI: 'mongodb://127.0.0.1:27017/x',
  CLIENT_URL: 'https://shop.example.org',
  JWT_ACCESS_SECRET: strongSecret(),
  JWT_REFRESH_SECRET: strongSecret(),
  ...over,
});

export function loadEnv(vars) {
  const base = { ...process.env };
  for (const k of MANAGED) delete base[k];
  const file = pathToFileURL(path.resolve('src/config/env.js')).href;
  const r = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `import('${file}').then(m=>console.log(JSON.stringify({env:m.env,isProd:m.isProd})))`],
    { env: { ...base, ...vars }, cwd: os.tmpdir(), encoding: 'utf8' }
  );
  return { code: r.status, stderr: r.stderr, json: r.status === 0 ? JSON.parse(r.stdout) : null };
}
