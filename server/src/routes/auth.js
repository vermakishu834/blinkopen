import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter, loginEmailLimiter, signupLimiter, refreshLimiter } from '../middleware/rateLimiters.js';
import { signupSchema, loginSchema } from '../validators/auth.js';
import * as c from '../controllers/authController.js';

const router = Router();

// Express 4 doesn't catch errors from async handlers, so we wrap them.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/signup', signupLimiter, validate({ body: signupSchema }), wrap(c.signup));
router.post('/login', loginLimiter, validate({ body: loginSchema }), loginEmailLimiter, wrap(c.login));
router.post('/refresh', refreshLimiter, wrap(c.refresh));
router.post('/logout', refreshLimiter, wrap(c.logout));
router.get('/me', requireAuth, wrap(c.me));

export default router;
