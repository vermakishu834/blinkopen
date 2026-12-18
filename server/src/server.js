import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';

async function start() {
  await mongoose.connect(env.MONGO_URI);
  console.log('MongoDB connected');
  const server = app.listen(env.PORT, () =>
    console.log(`BlinkOpen API running on http://localhost:${env.PORT} (${env.NODE_ENV})`)
  );

  // Close cleanly on Ctrl+C / platform shutdown.
  const shutdown = () => server.close(() => mongoose.disconnect().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
