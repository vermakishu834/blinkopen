// Rate-limit counters kept in MongoDB instead of memory. Serverless hosting runs several copies of
// the app; with in-memory counters each copy would allow its own 5 login attempts.
import crypto from 'node:crypto';
import mongoose from 'mongoose';

let indexReady;

export class MongoRateStore {
  localKeys = false; // counters are shared between copies

  constructor(prefix) {
    this.prefix = prefix;
  }

  init({ windowMs }) {
    this.windowMs = windowMs;
  }

  get collection() {
    return mongoose.connection.collection('ratelimits');
  }

  // Keys contain IPs/emails, so only a hash is stored.
  id(key) {
    return crypto.createHash('sha256').update(`${this.prefix}:${key}`).digest('hex');
  }

  async increment(key) {
    // MongoDB deletes expired counters by itself.
    indexReady ??= this.collection.createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { indexReady = undefined; });
    const now = new Date();
    const active = { $gt: ['$resetAt', now] };
    // One atomic step: count +1, or start a new window if the old one is over.
    const run = () => this.collection.findOneAndUpdate(
      { _id: this.id(key) },
      [{ $set: {
        hits: { $cond: [active, { $add: ['$hits', 1] }, 1] },
        resetAt: { $cond: [active, '$resetAt', new Date(now.getTime() + this.windowMs)] },
      } }],
      { upsert: true, returnDocument: 'after' }
    );
    let doc;
    try {
      doc = await run();
    } catch (err) {
      if (err.code !== 11000) throw err; // two first requests at once: the second just retries
      doc = await run();
    }
    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async decrement(key) {
    await this.collection.updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    await this.collection.deleteOne({ _id: this.id(key) });
  }
}
