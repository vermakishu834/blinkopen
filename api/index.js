// Vercel runs this file for every /api/* and /uploads/* request (see vercel.json).
// server/dist/vercel.js is server/src/vercel.js packed into one file by `npm run build:api` (client).
export { default } from '../server/dist/vercel.js';
