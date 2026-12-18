import { useCartStore } from '../store/cartStore.js';
import { formatPrice } from '../utils/formatPrice.js';

// Mobile-only bar pinned to the bottom (like quick-commerce apps) when the cart has items.
export default function CartBar() {
  const { count, cart, drawerOpen, openDrawer } = useCartStore();
  if (count === 0 || drawerOpen) return null;
  return (
    <button
      onClick={openDrawer}
      className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-2xl bg-brand-600 px-5 py-3.5 font-bold text-white shadow-xl sm:hidden"
    >
      <span>{count} {count === 1 ? 'item' : 'items'}{cart ? ` · ${formatPrice(cart.itemTotal)}` : ''}</span>
      <span>View cart →</span>
    </button>
  );
}
