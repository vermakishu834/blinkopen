// Builds the Express app. It does NOT call listen() so tests can import it.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import { UPLOAD_PATH } from './config/paths.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import cartRoutes from './routes/cart.js';
import addressRoutes from './routes/addresses.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import { globalLimiter } from './middleware/rateLimiters.js';

const app = express();

// How many proxies are in front of us (TRUST_PROXY). Too LOW and every user looks like the
// proxy's IP (shared rate-limit bucket); too HIGH and attackers can fake X-Forwarded-For.
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

// 1. Security headers. This API only returns JSON, so the CSP is very strict:
//    nothing may load or embed from our API responses.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
  })
);

// 2. CORS: ONLY our frontend may call the API, and it may send cookies.
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

// 3. Body parsing with a small size limit (stops huge-payload abuse).
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// 4. NoSQL injection defence: strips keys starting with "$" or containing "."
//    from body/params/query, e.g. { email: { "$gt": "" } } becomes { email: {} }.
app.use(mongoSanitize());

// 5. Never let browsers or proxies STORE API answers (orders, profile...). On a shared computer
//    the Back button could otherwise show the previous person's data after logout.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// 6. Flood guard for every API route (per IP). Login/signup/refresh have stricter limits of their own.
app.use('/api', globalLimiter(env.RATE_LIMIT_GLOBAL));

// Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// Uploaded product images. Only files WE created (random names, verified image types).
app.use(
  '/uploads',
  express.static(UPLOAD_PATH, {
    index: false,
    dotfiles: 'ignore',
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // frontend is another origin
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// 404 + central error handler (must be LAST)
app.use(notFound);
app.use(errorHandler);

export default app;
