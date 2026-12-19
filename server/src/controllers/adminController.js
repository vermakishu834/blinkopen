import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { slugify } from '../utils/slugify.js';
import { presentOrder, deriveStatus } from '../services/orderStatus.js';
import { audit } from '../utils/logger.js';
import { tryRemoveImage } from '../services/uploads.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function assertCategoryExists(id) {
  if (!(await Category.exists({ _id: id }))) throw new AppError(400, 'Category does not exist');
}
// A duplicate slug (same name + weight) shows up as Mongo error 11000.
const handleDuplicate = (err) => {
  if (err.code === 11000) throw new AppError(409, 'A product with this name and weight already exists');
  throw err;
};

export async function listProducts(req, res) {
  const { q, page, limit } = req.query;
  const filter = q ? { name: new RegExp(escapeRegex(q), 'i') } : {};
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort({ updatedAt: -1 })
      .skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter), // includes inactive products, unlike the public API
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}

export async function createProduct(req, res) {
  await assertCategoryExists(req.body.category);
  const slug = slugify(`${req.body.name} ${req.body.weight}`);
  const product = await Product.create({ ...req.body, slug }).catch(handleDuplicate);
  audit(req, 'product.create', { productId: String(product._id), name: product.name });
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  await assertCategoryExists(req.body.category);
  const slug = slugify(`${req.body.name} ${req.body.weight}`);
  const before = await Product.findById(req.params.id).select('image');
  const product = await Product.findByIdAndUpdate(
    req.params.id, { ...req.body, slug }, { new: true, runValidators: true }
  ).catch(handleDuplicate);
  if (!product) throw new AppError(404, 'Product not found');
  if (before && before.image !== product.image) await tryRemoveImage(before.image); // old picture replaced
  audit(req, 'product.update', { productId: String(product._id), price: product.price, stock: product.stock });
  res.json({ product });
}

export async function updateStock(req, res) {
  const product = await Product.findByIdAndUpdate(
    req.params.id, { stock: req.body.stock }, { new: true, runValidators: true }
  );
  if (!product) throw new AppError(404, 'Product not found');
  audit(req, 'product.stock', { productId: String(product._id), stock: product.stock });
  res.json({ product });
}

export async function deleteProduct(req, res) {
  // Old orders keep their own copy (snapshot) of name/price, so deleting is safe.
  // Carts that still hold it will show the line as "unavailable".
  const deleted = await Product.findOneAndDelete({ _id: req.params.id });
  if (!deleted) throw new AppError(404, 'Product not found');
  await tryRemoveImage(deleted.image); // don't leave the picture behind
  audit(req, 'product.delete', { productId: req.params.id });
  res.json({ ok: true });
}

// View only. Sends just what the page shows: no password hash, address or phone number.
export async function listUsers(req, res) {
  const { q, page, limit } = req.query;
  const match = q && new RegExp(escapeRegex(q), 'i');
  const filter = match ? { $or: [{ name: match }, { email: match }] } : {};
  const [users, total] = await Promise.all([
    User.find(filter).select('name email role createdAt').sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  // One query counts the orders of everyone on this page (instead of one query per person).
  const counts = await Order.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user', n: { $sum: 1 } } },
  ]);
  const byUser = new Map(counts.map((c) => [String(c._id), c.n]));
  const items = users.map((u) => ({ ...u, orderCount: byUser.get(String(u._id)) ?? 0 }));
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}

export async function listOrders(req, res) {
  const { page, limit } = req.query;
  const [orders, total] = await Promise.all([
    Order.find().populate('user', 'name email').sort({ placedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(),
  ]);
  res.json({ items: orders.map((o) => presentOrder(o)), page, limit, total, pages: Math.ceil(total / limit) });
}

export async function setOrderStatus(req, res) {
  const { status } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError(404, 'Order not found');

  const current = deriveStatus(order);
  if (current === 'cancelled') throw new AppError(409, 'A cancelled order cannot be changed');

  if (status === 'cancelled') {
    if (current === 'delivered') throw new AppError(409, 'A delivered order cannot be cancelled');
    // Atomic claim: only ONE request can flip it to cancelled, so stock is returned exactly once.
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: { $ne: 'cancelled' } },
      { status: 'cancelled', statusLocked: true },
      { new: true }
    );
    if (!claimed) throw new AppError(409, 'A cancelled order cannot be changed');
    await Promise.all(
      claimed.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } }))
    );
    audit(req, 'order.status', { orderId: String(claimed._id), status: 'cancelled' });
    return res.json({ order: presentOrder(claimed) });
  }

  // Manual status: lock it so the clock stops overriding it.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: { $ne: 'cancelled' } },
    { status, statusLocked: true },
    { new: true }
  );
  if (!updated) throw new AppError(409, 'A cancelled order cannot be changed');
  audit(req, 'order.status', { orderId: String(updated._id), status });
  res.json({ order: presentOrder(updated) });
}
