import { defineConfig } from 'vitest/config';
import os from 'node:os';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/helpers/setup.js'],
    // Fake, test-only values so tests never touch real secrets or a real DB.
    env: {
      NODE_ENV: 'test',
      MONGO_URI: 'mongodb://127.0.0.1:27017/unused-in-tests',
      CLIENT_URL: 'http://localhost:5173',
      JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret-123',
      JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret-123',
      RATE_LIMIT_GLOBAL: '100000', // the dedicated test below checks the real limiter with a small limit
      UPLOAD_DIR: path.join(os.tmpdir(), 'blinkopen-test-uploads'),
    },
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
