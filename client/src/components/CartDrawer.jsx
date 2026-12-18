import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCartStore } from '../store/cartStore.js';
import { useAuthStore } from '../store/authStore.js';
import QtyStepper from './QtyStepper.jsx';
import EmptyState from './EmptyState.jsx';
import { formatPrice } from '../utils/formatPrice.js';

const ISSUE_TEXT = {
  unavailable: 'No longer available',
  insufficient_stock: 'Not enough stock',
};

function BillRow({ label, value, strong, good }) {
  return (
    <div className={`flex justify-between ${strong ? 'border-t border-dashed border-slate-300 pt-2 text-base font-extrabold' : 'text-sm text-slate-600'}`}>
      <span>{label}</span>
      <span className={good ? 'font-semibold text-brand-700' : ''}>{value}</span>
    </div>
  );
}

export default function CartDrawer() {
  const { drawerOpen, closeDrawer, cart, setQty } = useCartStore();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const closeRef = useRef(null);

  // Esc closes; page behind doesn't scroll while the drawer is open.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen, closeDrawer]);

  const lines = cart?.lines ?? [];
  const buyable = lines.filter((l) => !l.issue);

  function goCheckout() {
    closeDrawer();
    navigate(user ? '/checkout' : '/login', { state: { from: '/checkout' } });
  }

  return (
    <>
      <div
        onClick={closeDrawer}
        className={`fixed inset-0 z-50 bg-black/40 transition-opacity ${drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-surface shadow-2xl transition-all duration-300 ${drawerOpen ? 'translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <h2 className="text-lg font-extrabold">My cart</h2>
          <button ref={closeRef} onClick={closeDrawer} aria-label="Close cart" className="rounded-lg px-3 py-1 text-xl hover:bg-slate-100">✕</button>
        </div>

        {!user ? (
          <EmptyState icon="🔑" title="Log in to see your cart" hint="Your cart is saved to your account."
            action={<button onClick={() => { closeDrawer(); navigate('/login'); }} className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Log in</button>} />
        ) : lines.length === 0 ? (
          <EmptyState icon="🛒" title="Your cart is empty" hint="Add some groceries and they will show up here."
            action={<button onClick={() => { closeDrawer(); navigate('/'); }} className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Start shopping</button>} />
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {cart.itemTotal > 0 && (
                <p className={`mb-3 rounded-xl px-3 py-2 text-sm font-medium ${cart.amountToFreeDelivery === 0 ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-900'}`}>
                  {cart.amountToFreeDelivery === 0
                    ? '🎉 You get free delivery!'
                    : `Add ${formatPrice(cart.amountToFreeDelivery)} more for free delivery`}
                </p>
              )}
              <ul className="divide-y divide-slate-200 rounded-2xl bg-white px-3">
                {lines.map((l) => (
                  <li key={l.productId} className="flex items-center gap-3 py-3">
                    {l.issue === 'unavailable' ? (
                      <div className="grid h-14 w-14 place-items-center rounded-lg bg-slate-100">⚠️</div>
                    ) : (
                      <img src={l.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{l.name ?? 'Item'}</div>
                      {l.weight && <div className="text-xs text-slate-500">{l.weight}</div>}
                      {l.issue ? (
                        <div className="text-xs font-semibold text-red-600">
                          {ISSUE_TEXT[l.issue]}{l.issue === 'insufficient_stock' && ` (only ${l.stock} left)`}
                        </div>
                      ) : (
                        <div className="text-sm font-bold">{formatPrice(l.lineTotal)}</div>
                      )}
                    </div>
                    {l.issue === 'unavailable' ? (
                      <button onClick={() => setQty(l.productId, 0)} className="text-sm font-semibold text-red-600">Remove</button>
                    ) : (
                      <QtyStepper qty={l.qty} stock={l.stock} onChange={(q) => setQty(l.productId, q)} size="sm" label={l.name} />
                    )}
                  </li>
                ))}
              </ul>

              <section className="mt-4 space-y-2 rounded-2xl bg-white p-4" aria-label="Bill summary">
                <h3 className="font-bold">Bill summary</h3>
                <BillRow label="Item total" value={formatPrice(cart.itemTotal)} />
                <BillRow label="Delivery fee" value={cart.deliveryFee === 0 ? 'FREE' : formatPrice(cart.deliveryFee)} good={cart.deliveryFee === 0} />
                <BillRow label="Handling fee" value={formatPrice(cart.handlingFee)} />
                <BillRow label="Grand total" value={formatPrice(cart.grandTotal)} strong />
                {cart.savings > 0 && (
                  <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800">
                    You are saving {formatPrice(cart.savings)} on this order
                  </p>
                )}
              </section>
            </div>

            <div className="border-t border-slate-200 bg-white p-4">
              <button
                onClick={goCheckout}
                disabled={buyable.length === 0}
                className="flex w-full items-center justify-between rounded-xl bg-brand-600 px-5 py-3.5 font-bold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                <span>{formatPrice(cart.grandTotal)}</span>
                <span>Proceed to checkout →</span>
              </button>
              {cart.hasIssues && <p className="mt-2 text-center text-xs text-red-600">Some items need attention. They are not included in the total.</p>}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
