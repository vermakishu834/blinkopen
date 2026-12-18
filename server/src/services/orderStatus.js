// Simulated "live" tracking. Nothing runs in the background: the status is CALCULATED
// from the clock each time someone asks, using placedAt and etaAt.
//
//   0% ──15%──────────50%────────────100%
//   placed | packing | out_for_delivery | delivered
//
// An admin can override this (status is then "locked" and stored as-is).

const STEPS = [
  { key: 'placed', label: 'Order placed' },
  { key: 'packing', label: 'Packing' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
];
const PACKING_AT = 0.15; // fraction of the total delivery time
const OUT_FOR_DELIVERY_AT = 0.5;

export function deriveStatus(order, now = Date.now()) {
  // Manually set by an admin (or cancelled): trust the stored value.
  if (order.statusLocked || order.status === 'cancelled') return order.status;

  const start = new Date(order.placedAt).getTime();
  const end = new Date(order.etaAt).getTime();
  const progress = end > start ? (now - start) / (end - start) : 1;

  if (progress >= 1) return 'delivered';
  if (progress >= OUT_FOR_DELIVERY_AT) return 'out_for_delivery';
  if (progress >= PACKING_AT) return 'packing';
  return 'placed';
}

export function trackingView(order, now = Date.now()) {
  const status = deriveStatus(order, now);
  const cancelled = status === 'cancelled';
  const currentIndex = STEPS.findIndex((s) => s.key === status);
  const steps = STEPS.map((s, i) => ({
    ...s,
    done: !cancelled && i < currentIndex,
    current: !cancelled && i === currentIndex,
  }));
  const finished = cancelled || status === 'delivered';
  const secondsRemaining = finished
    ? 0
    : Math.max(0, Math.ceil((new Date(order.etaAt).getTime() - now) / 1000));
  return { status, steps, secondsRemaining, serverTime: new Date(now).toISOString() };
}

// What we send to the browser: the saved order + live status + tracking info.
export function presentOrder(orderDoc, now = Date.now()) {
  const order = orderDoc.toObject ? orderDoc.toObject() : orderDoc;
  const tracking = trackingView(order, now);
  const { statusLocked, __v, ...rest } = order;
  return { ...rest, status: tracking.status, tracking };
}
