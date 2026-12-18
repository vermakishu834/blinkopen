import { AppError } from '../utils/AppError.js';
import { isProd } from '../config/env.js';
import { logSecurity } from '../utils/logger.js';

export const notFound = (_req, _res, next) => next(new AppError(404, 'Route not found'));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  // Known, safe errors
  if (err.isOperational) {
    if (err.status === 403) {
      logSecurity('access.forbidden', { userId: req.user ? String(req.user.id) : undefined, ip: req.ip, method: req.method, path: req.originalUrl.split('?')[0] });
    }
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // Body parser problems: bad JSON / body too large
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  // Upload problems (multer)
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Image must be under 2MB' });
  if (err.name === 'MulterError') return res.status(400).json({ error: 'Invalid upload' });
  // Mongoose schema validation (e.g. a required field is empty): the client's fault, not ours
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed' });
  // Bad ObjectId in a URL, etc.
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID' });
  }

  // Anything else is a BUG. Log everything on the server...
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  // ...but tell the client as little as possible in production.
  res.status(500).json({
    error: 'Something went wrong',
    ...(isProd ? {} : { debug: err.message, stack: err.stack }),
  });
};
