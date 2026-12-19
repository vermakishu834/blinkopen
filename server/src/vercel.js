// Serverless entry point. server.js opens a port and stays running; on Vercel a function is
// started on demand instead, so we connect once and reuse that connection while it stays warm.
import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';

let connecting;

export default async function handler(req, res) {
  try {
    connecting ??= mongoose.connect(env.MONGO_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000, family: 4 });
    await connecting;
  } catch (err) {
    connecting = undefined; // try again on the next request
    // Codes only: a full error message could contain the server address.
    const codes = [...(err.reason?.servers?.values() ?? [])].map((d) => d.error?.cause?.code ?? d.error?.name);
    console.error('Database connection failed:', err.name, err.code ?? '', codes.join(', '));
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'The store is starting up. Please try again in a moment.' }));
  }
  return app(req, res);
}
