// Starts a throwaway in-memory MongoDB for tests: never touches your real data.
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;
export async function connectTestDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}
export async function clearTestDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}
export async function disconnectTestDb() {
  await mongoose.disconnect();
  await mongod?.stop();
}

// Rate limits are per IP. Giving each test its own fake IP (via X-Forwarded-For,
// honoured because app has trust proxy = 1) keeps tests independent.
let n = 0;
export const freshIp = () => `10.0.${Math.floor(++n / 250)}.${n % 250}`;
