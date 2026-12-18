// Places an order. Trust nothing from the browser: items come from the user's SAVED cart,
// prices from the DATABASE, stock is reduced ATOMICALLY.
import Cart from '../models/Cart.js';
import Address from '../models/Address.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { priceItems } from './pricing.js';
import { checkPincode } from './delivery.js';
import { SLOTS, MAX_OPEN_ORDERS } from '../config/constants.js';

export async function placeOrder(userId, { addressId, slot }) {
  // 1. Cheap checks first (nothing changed yet). The address must belong to THIS user.
  const address = await Address.findOne({ _id: addressId, user: userId });
  if (!address) throw new AppError(404, 'Address not found');
  const delivery = checkPincode(address.pincode);
  if (!delivery.serviceable) throw new AppError(400, 'Sorry, we do not deliver to this pincode yet');

  // 1b. Not more than a few orders "on the way" at once. (An order is open until it is delivered
  //     or cancelled. Automatic ones are delivered once their ETA has passed.) This is a soft
  //     limit: two requests in the same millisecond could both slip through at 4 open orders.
  const open = await Order.countDocuments({
    user: userId,
    $or: [
      { statusLocked: true, status: { $nin: ['delivered', 'cancelled'] } },
      { statusLocked: { $ne: true }, status: { $ne: 'cancelled' }, etaAt: { $gt: new Date() } },
    ],
  });
  if (open >= MAX_OPEN_ORDERS) {
    throw new AppError(429, `You already have ${MAX_OPEN_ORDERS} orders on the way. Please wait for one to arrive.`);
  }

  // 2. CLAIM the cart: delete-and-return in one atomic step. If the user double-clicks or
  //    fires two checkouts at once, only ONE of them gets the items; the other sees an empty cart.
  const cart = await Cart.findOneAndDelete({ user: userId });
  if (!cart || cart.items.length === 0) throw new AppError(400, 'Your cart is empty');

  const decremented = []; // remember what we took, so we can give it back on failure
  try {
    // 3. Prices + totals from the database, right now.
    const priced = await priceItems(cart.items);
    if (priced.hasIssues) {
      throw new AppError(409, 'Some items are unavailable or low on stock. Please review your cart.');
    }

    // 4. Atomic stock decrement. The filter "stock >= qty" and the $inc happen in ONE
    //    database operation, so two buyers can never both get the last item.
    //    We also require the price to be unchanged since we priced it.
    for (const line of priced.lines) {
      const updated = await Product.findOneAndUpdate(
        { _id: line.productId, isActive: true, price: line.unitPrice, stock: { $gte: line.qty } },
        { $inc: { stock: -line.qty } }
      );
      if (!updated) {
        throw new AppError(409, `"${line.name}" just sold out or changed price. Please review your cart.`);
      }
      decremented.push(line);
    }

    // 5. Save the order as a SNAPSHOT of what was bought and at what price.
    const minutes = SLOTS[slot].minutes ?? delivery.minutes;
    const order = await Order.create({
      user: userId,
      items: priced.lines.map((l) => ({
        product: l.productId, name: l.name, weight: l.weight, qty: l.qty, unitPrice: l.unitPrice,
      })),
      addressSnapshot: {
        label: address.label, line1: address.line1, line2: address.line2,
        city: address.city, pincode: address.pincode, phone: address.phone,
      },
      slot: SLOTS[slot].label,
      itemTotal: priced.itemTotal,
      deliveryFee: priced.deliveryFee,
      handlingFee: priced.handlingFee,
      grandTotal: priced.grandTotal,
      etaAt: new Date(Date.now() + minutes * 60 * 1000),
    });
    return order;
  } catch (err) {
    // 6. Anything failed: put the stock back and give the user their cart back.
    await Promise.all(
      decremented.map((l) => Product.updateOne({ _id: l.productId }, { $inc: { stock: l.qty } }))
    );
    await Cart.updateOne(
      { user: userId },
      { $setOnInsert: { items: cart.items } }, // only if they haven't started a new cart meanwhile
      { upsert: true }
    );
    throw err;
  }
}
