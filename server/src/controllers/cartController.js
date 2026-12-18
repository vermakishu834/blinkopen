import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { priceItems } from '../services/pricing.js';
import { MAX_CART_LINES } from '../config/constants.js';

// The cart is ALWAYS looked up by req.user.id (from the verified token).
// There is no user id in the URL or body, so one user cannot reach another's cart (IDOR).
async function respond(res, userId, status = 200) {
  const cart = await Cart.findOne({ user: userId });
  const priced = await priceItems(cart?.items ?? []);
  res.status(status).json({ cart: priced });
}

export const getCart = (req, res) => respond(res, req.user.id);

export async function setItem(req, res) {
  const { productId, qty } = req.body;
  const user = req.user.id;

  if (qty === 0) {
    await Cart.updateOne({ user }, { $pull: { items: { product: productId } } });
    return respond(res, user);
  }

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new AppError(404, 'Product not found');
  if (qty > product.stock) {
    throw new AppError(409, product.stock === 0 ? 'Out of stock' : `Only ${product.stock} left`);
  }

  // Update the line if it exists...
  const updated = await Cart.updateOne(
    { user, 'items.product': productId },
    { $set: { 'items.$.qty': qty } },
    { runValidators: true }
  );
  // ...otherwise add a new line (with a cap on how many different items).
  if (updated.matchedCount === 0) {
    const existing = await Cart.findOne({ user }).select('items');
    if ((existing?.items.length ?? 0) >= MAX_CART_LINES) {
      throw new AppError(400, `Cart can hold at most ${MAX_CART_LINES} different items`);
    }
    await Cart.updateOne(
      { user },
      { $push: { items: { product: productId, qty } } },
      { upsert: true, runValidators: true }
    );
  }
  await respond(res, user);
}

export async function clearCart(req, res) {
  await Cart.deleteOne({ user: req.user.id });
  await respond(res, req.user.id);
}
