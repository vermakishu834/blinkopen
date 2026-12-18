import { create } from 'zustand';
import { api } from '../api/client.js';
import { toast } from './toastStore.js';

// Mirrors the server limit for the UI only (the server enforces it for real).
export const MAX_QTY = 10;

const fromCart = (cart) => {
  const qty = {};
  for (const l of cart?.lines ?? []) qty[l.productId] = l.qty;
  return qty;
};
const sum = (qty) => Object.values(qty).reduce((a, b) => a + b, 0);

// All cart writes go through ONE queue so they reach the server in the order the user
// clicked. (Two quick taps on "+" must not be processed as 2 then 1.)
let chain = Promise.resolve();
const enqueue = (job) => (chain = chain.then(job, job));

export const useCartStore = create((set, get) => ({
  cart: null, // the SERVER's priced cart: all money comes from here, never computed here
  qty: {}, // productId -> qty, updated instantly (optimistic) so the stepper feels fast
  count: 0,
  pending: 0,
  drawerOpen: false,

  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),

  applyCart: (cart) => {
    const qty = fromCart(cart);
    set({ cart, qty, count: sum(qty) });
  },
  reset: () => set({ cart: null, qty: {}, count: 0, pending: 0 }),

  fetchCart: async () => {
    try {
      const { cart } = await api.get('/cart');
      if (get().pending === 0) get().applyCart(cart);
    } catch {
      /* not logged in or offline: keep the current state */
    }
  },

  setQty: (productId, qty) => {
    // 1. Update the screen immediately.
    const next = { ...get().qty };
    if (qty <= 0) delete next[productId];
    else next[productId] = qty;
    set((s) => ({ qty: next, count: sum(next), pending: s.pending + 1 }));

    // 2. Tell the server (in order). The server answers with the real, priced cart.
    return enqueue(async () => {
      try {
        const { cart } = await api.put('/cart/items', { productId, qty });
        set((s) => ({ pending: s.pending - 1 }));
        if (get().pending === 0) get().applyCart(cart); // only the LAST answer matters
      } catch (err) {
        set((s) => ({ pending: s.pending - 1 }));
        toast.error(err.message); // e.g. "Only 3 left"
        if (get().pending === 0) await get().fetchCart(); // roll back to the truth
      }
    });
  },
}));
