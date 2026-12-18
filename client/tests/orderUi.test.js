import { describe, it, expect } from 'vitest';
import { formatCountdown, isFinished, STATUS_LABEL } from '../src/utils/orderUi.js';

describe('order UI helpers', () => {
  it.each([[0, '00:00'], [5, '00:05'], [125, '02:05'], [600, '10:00'], [-3, '00:00'], [59.9, '00:59']])(
    'formatCountdown(%s) = %s', (s, out) => expect(formatCountdown(s)).toBe(out));
  it('knows which statuses are final', () => {
    expect(isFinished('delivered')).toBe(true);
    expect(isFinished('cancelled')).toBe(true);
    expect(isFinished('packing')).toBe(false);
  });
  it('has a label for every status the server can send', () => {
    for (const s of ['placed', 'packing', 'out_for_delivery', 'delivered', 'cancelled']) expect(STATUS_LABEL[s]).toBeTruthy();
  });
});
