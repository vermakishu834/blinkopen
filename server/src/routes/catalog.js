import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  listProductsQuery, bestsellersQuery, idParam, pincodeQuery,
} from '../validators/catalog.js';
import * as c from '../controllers/catalogController.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// All public (read-only). Declared before "/:id" so "bestsellers" isn't read as an id.
router.get('/categories', wrap(c.listCategories));
router.get('/products', validate({ query: listProductsQuery }), wrap(c.listProducts));
router.get('/products/bestsellers', validate({ query: bestsellersQuery }), wrap(c.bestsellers));
router.get('/products/:id', validate({ params: idParam }), wrap(c.getProduct));
router.get('/delivery/check', validate({ query: pincodeQuery }), wrap(c.deliveryCheck));

export default router;
