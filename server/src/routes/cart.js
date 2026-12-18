import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { setItemSchema } from '../validators/cart.js';
import * as c from '../controllers/cartController.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth); // every cart route needs a logged-in user

router.get('/', wrap(c.getCart));
router.put('/items', validate({ body: setItemSchema }), wrap(c.setItem));
router.delete('/', wrap(c.clearCart));

export default router;
