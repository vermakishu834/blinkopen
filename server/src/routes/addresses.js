import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { addressSchema, idParams } from '../validators/address.js';
import * as c from '../controllers/addressController.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.use(requireAuth);

router.get('/', wrap(c.listAddresses));
router.post('/', validate({ body: addressSchema }), wrap(c.createAddress));
router.put('/:id', validate({ params: idParams, body: addressSchema }), wrap(c.updateAddress));
router.delete('/:id', validate({ params: idParams }), wrap(c.deleteAddress));

export default router;
