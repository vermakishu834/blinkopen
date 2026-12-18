import { create } from 'zustand';

// Minimal for now (Step 9): just what the header needs. Step 10 adds the real cart logic
// (fetching the server-priced cart, +/- stepper, drawer contents).
export const useCartStore = create((set) => ({
  count: 0,
  drawerOpen: false,
  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
}));
