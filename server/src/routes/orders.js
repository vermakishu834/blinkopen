import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { checkoutSchema } from '../validators/order.js';
import { idParams } from '../validators/address.js';
import * as c from '../controllers/orderController.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.use(requireAuth);

router.get('/slots', c.listSlots); // before "/:id"
router.post('/', validate({ body: checkoutSchema }), wrap(c.checkout));
router.get('/', wrap(c.listMyOrders));
router.get('/:id', validate({ params: idParams }), wrap(c.getMyOrder));

export default router;
