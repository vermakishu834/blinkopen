import { describe, it, expect } from 'vitest';
import { computeTotals } from '../src/services/pricing.js';

const line = (unitPrice, qty = 1) => ({ unitPrice, qty });

describe('computeTotals (paise)', () => {
  it('empty cart costs nothing (no fees)', () => {
    expect(computeTotals([])).toEqual({ itemTotal: 0, deliveryFee: 0, handlingFee: 0, grandTotal: 0 });
  });

  it('below ₹199: adds ₹25 delivery + ₹5 handling', () => {
    expect(computeTotals([line(10000)])).toEqual({
      itemTotal: 10000, deliveryFee: 2500, handlingFee: 500, grandTotal: 13000,
    });
  });

  it('just under the threshold still pays delivery (₹198.99)', () => {
    const t = computeTotals([line(19899)]);
    expect(t.deliveryFee).toBe(2500);
  });

  it('exactly ₹199 and above gets FREE delivery (handling still applies)', () => {
    const t = computeTotals([line(19900)]);
    expect(t.deliveryFee).toBe(0);
    expect(t.handlingFee).toBe(500);
    expect(t.grandTotal).toBe(20400);
  });

  it('multiplies by quantity and sums several lines', () => {
    const t = computeTotals([line(4800, 3), line(2800, 2)]); // 14400 + 5600
    expect(t.itemTotal).toBe(20000);
    expect(t.deliveryFee).toBe(0);
    expect(t.grandTotal).toBe(20500);
  });

  it('always returns whole numbers (no float drift)', () => {
    const t = computeTotals([line(3333, 3), line(1999, 7)]);
    for (const v of Object.values(t)) expect(Number.isInteger(v)).toBe(true);
  });
});
