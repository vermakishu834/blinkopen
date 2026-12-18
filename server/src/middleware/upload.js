// Secure image upload. Never trust what the browser says about the file:
//  - size limit 2MB (multer stops reading beyond it)
//  - the REAL type is read from the file's first bytes ("magic numbers"), not from the
//    filename or the Content-Type header (both are attacker-controlled)
//  - only jpg / png / webp (so no SVG/HTML that could run scripts)
//  - saved under a random name we choose, so "../../evil.js" or "shell.php" can't land on disk
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_PATH } from '../config/paths.js';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/logger.js';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const parseUpload = multer({
  storage: multer.memoryStorage(), // keep in RAM (max 2MB) until we've checked it
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
}).single('image');

export async function saveVerifiedImage(req, res) {
  if (!req.file) throw new AppError(400, 'Choose an image file (field name "image")');
  const type = await fileTypeFromBuffer(req.file.buffer);
  const ext = type && ALLOWED[type.mime];
  if (!ext) throw new AppError(400, 'Only JPG, PNG or WebP images are allowed');

  const filename = `${crypto.randomUUID()}.${ext}`; // our name, never the user's
  await fs.mkdir(UPLOAD_PATH, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_PATH, filename), req.file.buffer);
  audit(req, 'upload', { file: filename, bytes: req.file.size });
  res.status(201).json({ url: `/uploads/${filename}` });
}
