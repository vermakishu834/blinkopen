import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const UPLOAD_PATH = path.resolve(serverRoot, env.UPLOAD_DIR);
