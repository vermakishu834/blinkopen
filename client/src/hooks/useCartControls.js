import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { useCartStore } from '../store/cartStore.js';
import { toast } from '../store/toastStore.js';

// Gives a component the quantity of one product + a setter that sends guests to login.
export function useCartControls(productId) {
  const user = useAuthStore((s) => s.user);
  const qty = useCartStore((s) => s.qty[productId] ?? 0);
  const setQty = useCartStore((s) => s.setQty);
  const navigate = useNavigate();
  const location = useLocation();

  function change(next) {
    if (!user) {
      toast.info('Please log in to add items to your cart');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setQty(productId, next);
  }
  return { qty, change };
}
