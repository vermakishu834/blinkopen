import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/api/client.js', () => ({
  api: { get: vi.fn(), put: vi.fn() },
  onAuthFailure: () => {},
}));
import { api } from '../src/api/client.js';
import { useCartStore } from '../src/store/cartStore.js';
import { useToastStore } from '../src/store/toastStore.js';

const cartWith = (...pairs) => ({
  lines: pairs.map(([productId, qty]) => ({ productId, qty })),
  itemTotal: 0,
});
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.resetAllMocks();
  useCartStore.getState().reset();
  useToastStore.setState({ toasts: [] });
});

describe('cart store', () => {
  it('updates the count INSTANTLY, before the server answers', async () => {
    let finish;
    api.put.mockImplementation(() => new Promise((r) => { finish = r; }));
    const p = useCartStore.getState().setQty('milk', 2);
    expect(useCartStore.getState().qty.milk).toBe(2); // already on screen
    expect(useCartStore.getState().count).toBe(2);
    await tick(); // let the queued request start
    finish({ cart: cartWith(['milk', 2]) });
    await p;
    expect(useCartStore.getState().cart.lines).toHaveLength(1); // server cart stored
  });

  it('sends rapid clicks to the server IN ORDER, one at a time', async () => {
    const order = [];
    api.put.mockImplementation(async (_url, body) => {
      order.push(`start ${body.qty}`);
      await tick();
      order.push(`end ${body.qty}`);
      return { cart: cartWith(['milk', body.qty]) };
    });
    const s = useCartStore.getState();
    await Promise.all([s.setQty('milk', 1), s.setQty('milk', 2), s.setQty('milk', 3)]);
    expect(order).toEqual(['start 1', 'end 1', 'start 2', 'end 2', 'start 3', 'end 3']);
    expect(useCartStore.getState().qty.milk).toBe(3);
  });

  it('qty 0 removes the product from the local map', async () => {
    api.put.mockResolvedValue({ cart: cartWith() });
    await useCartStore.getState().setQty('milk', 0);
    expect(useCartStore.getState().qty).toEqual({});
    expect(useCartStore.getState().count).toBe(0);
  });

  it('on a server error: shows the message and rolls back to the real cart', async () => {
    api.put.mockRejectedValue(Object.assign(new Error('Only 2 left'), { status: 409 }));
    api.get.mockResolvedValue({ cart: cartWith(['milk', 1]) });
    await useCartStore.getState().setQty('milk', 9);
    expect(useToastStore.getState().toasts[0].message).toBe('Only 2 left');
    expect(useCartStore.getState().qty.milk).toBe(1); // back to what the server has
  });

  it('reset() clears everything (used on logout)', () => {
    useCartStore.setState({ qty: { a: 2 }, count: 2, cart: cartWith(['a', 2]) });
    useCartStore.getState().reset();
    expect(useCartStore.getState()).toMatchObject({ qty: {}, count: 0, cart: null });
  });
});
