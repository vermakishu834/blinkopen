import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { parseUpload, saveVerifiedImage } from '../middleware/upload.js';
import {
  productSchema, stockSchema, adminProductsQuery, adminOrdersQuery, adminUsersQuery, orderStatusSchema, idParams,
} from '../validators/admin.js';
import * as c from '../controllers/adminController.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// SERVER-SIDE role check for EVERY route below. Hiding buttons in the UI is not security.
// Order matters: log in first (401), then check the role (403), only then parse uploads etc.
router.use(requireAuth, requireAdmin);

router.get('/products', validate({ query: adminProductsQuery }), wrap(c.listProducts));
router.post('/products', validate({ body: productSchema }), wrap(c.createProduct));
router.put('/products/:id', validate({ params: idParams, body: productSchema }), wrap(c.updateProduct));
router.patch('/products/:id/stock', validate({ params: idParams, body: stockSchema }), wrap(c.updateStock));
router.delete('/products/:id', validate({ params: idParams }), wrap(c.deleteProduct));

router.post('/uploads', parseUpload, wrap(saveVerifiedImage));

router.get('/orders', validate({ query: adminOrdersQuery }), wrap(c.listOrders));
router.patch('/orders/:id/status', validate({ params: idParams, body: orderStatusSchema }), wrap(c.setOrderStatus));

router.get('/users', validate({ query: adminUsersQuery }), wrap(c.listUsers)); // view only

export default router;
