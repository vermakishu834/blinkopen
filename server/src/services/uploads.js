// Cleans up uploaded images that no product uses any more.
import fs from 'node:fs/promises';
import path from 'node:path';
import Product from '../models/Product.js';
import { UPLOAD_PATH } from '../config/paths.js';

// ONLY files we created ourselves (random UUID names from middleware/upload.js) can be deleted.
// Placeholders, empty values and anything unusual are never touched.
const OWN_FILE = /^\/uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

export async function removeImageIfUnused(imageUrl) {
  const match = OWN_FILE.exec(typeof imageUrl === 'string' ? imageUrl : '');
  if (!match) return false;
  if (await Product.exists({ image: imageUrl })) return false; // another product still uses it

  const file = path.join(UPLOAD_PATH, match[1]);
  if (path.dirname(file) !== UPLOAD_PATH) return false; // belt and braces: must be directly inside uploads/
  try {
    await fs.unlink(file);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') return false; // already gone
    throw err;
  }
}

// Cleanup is housekeeping: if it fails, log it but never fail the admin's request.
export async function tryRemoveImage(imageUrl) {
  try {
    await removeImageIfUnused(imageUrl);
  } catch (err) {
    console.error('Could not remove old image', imageUrl, err.message);
  }
}
