// THE ONLY PLACE where prices and totals are calculated. Cart view and checkout both use it.
// Rule: prices come from the DATABASE. Nothing the browser sends is ever used as a price.
import Product from '../models/Product.js';
import {
  FREE_DELIVERY_THRESHOLD, DELIVERY_FEE, HANDLING_FEE,
} from '../config/constants.js';

// Pure function (no DB) so it's easy to unit-test. lines: [{ unitPrice, qty }] in paise.
export function computeTotals(lines) {
  const itemTotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  if (itemTotal === 0) {
    return { itemTotal: 0, deliveryFee: 0, handlingFee: 0, grandTotal: 0 };
  }
  const deliveryFee = itemTotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const handlingFee = HANDLING_FEE;
  return { itemTotal, deliveryFee, handlingFee, grandTotal: itemTotal + deliveryFee + handlingFee };
}

// items: [{ product: ObjectId|string, qty }]  ->  priced lines + totals, from fresh DB data.
export async function priceItems(items) {
  const products = await Product.find({ _id: { $in: items.map((i) => i.product) } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = items.map(({ product: id, qty }) => {
    const p = byId.get(String(id));
    if (!p || !p.isActive) return { productId: String(id), qty, issue: 'unavailable' };
    const issue = qty > p.stock ? 'insufficient_stock' : null;
    return {
      productId: String(p._id),
      name: p.name,
      weight: p.weight,
      image: p.image,
      mrp: p.mrp,
      unitPrice: p.price,
      discountPercent: p.discountPercent,
      stock: p.stock,
      qty,
      lineTotal: p.price * qty,
      issue,
    };
  });

  // Only lines that can actually be bought count towards the bill.
  const buyable = lines.filter((l) => !l.issue);
  const totals = computeTotals(buyable);
  const savings = buyable.reduce((s, l) => s + (l.mrp - l.unitPrice) * l.qty, 0);
  const amountToFreeDelivery =
    totals.itemTotal > 0 ? Math.max(0, FREE_DELIVERY_THRESHOLD - totals.itemTotal) : 0;

  return { lines, ...totals, savings, amountToFreeDelivery, hasIssues: buyable.length !== lines.length };
}
