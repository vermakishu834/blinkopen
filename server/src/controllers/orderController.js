import Order from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { placeOrder } from '../services/checkout.js';
import { presentOrder } from '../services/orderStatus.js';
import { SLOTS } from '../config/constants.js';
import { logSecurity } from '../utils/logger.js';

export const listSlots = (_req, res) =>
  res.json({ items: Object.entries(SLOTS).map(([id, s]) => ({ id, label: s.label })) });

export async function checkout(req, res) {
  const order = await placeOrder(req.user.id, req.body);
  logSecurity('order.placed', { userId: String(req.user.id), orderId: String(order._id), total: order.grandTotal, ip: req.ip });
  res.status(201).json({ order: presentOrder(order) });
}

// Only the logged-in user's orders. The user id comes from the token, never from the request.
export async function listMyOrders(req, res) {
  const items = await Order.find({ user: req.user.id }).sort({ placedAt: -1 }).limit(100);
  res.json({ items: items.map((o) => presentOrder(o)) });
}

export async function getMyOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) throw new AppError(404, 'Order not found'); // same answer for "not yours" and "doesn't exist"
  res.json({ order: presentOrder(order) });
}
