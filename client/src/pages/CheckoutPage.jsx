import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useCartStore } from '../store/cartStore.js';
import { toast } from '../store/toastStore.js';
import AddressForm from '../components/AddressForm.jsx';
import BillSummary from '../components/BillSummary.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { formatPrice } from '../utils/formatPrice.js';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useCartStore((s) => s.cart);
  const fetchCart = useCartStore((s) => s.fetchCart);
  const addresses = useApi('/addresses');
  const slots = useApi('/orders/slots');
  const [addressId, setAddressId] = useState('');
  const [slot, setSlot] = useState('express');
  const [adding, setAdding] = useState(false);
  const [placing, setPlacing] = useState(false);

  useEffect(() => { fetchCart(); }, [fetchCart]); // always show the freshest server prices

  // Select the first address once they load.
  const list = addresses.data?.items ?? [];
  useEffect(() => {
    if (!addressId && list.length > 0) setAddressId(list[0]._id);
  }, [list, addressId]);

  async function removeAddress(id) {
    try {
      await api.delete(`/addresses/${id}`);
      if (addressId === id) setAddressId('');
      addresses.reload();
    } catch (err) { toast.error(err.message); }
  }

  async function pay() {
    setPlacing(true);
    try {
      // We send ONLY which address and which slot. The server uses your saved cart and its
      // own prices. Nothing about money is sent from here.
      const { order } = await api.post('/orders', { addressId, slot });
      await fetchCart(); // server emptied the cart
      toast.success('Demo order placed!');
      navigate(`/order-confirmation/${order._id}`, { replace: true });
    } catch (err) {
      toast.error(err.message);
      fetchCart(); // prices/stock may have changed: show the truth
    } finally {
      setPlacing(false);
    }
  }

  if (!cart) return <Skeleton className="h-64 w-full" />;
  if (cart.lines.length === 0) {
    return <EmptyState icon="🛒" title="Your cart is empty" hint="Add items before checking out."
      action={<Link to="/" className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Start shopping</Link>} />;
  }
  const canPay = !!addressId && !cart.hasIssues && cart.itemTotal > 0 && !placing;

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Checkout</h1>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section aria-label="Delivery address">
            <h2 className="mb-2 font-bold">1. Delivery address</h2>
            {addresses.status === 'loading' && <Skeleton className="h-24 w-full" />}
            <div className="space-y-2">
              {list.map((a) => (
                <label key={a._id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white p-4 ${addressId === a._id ? 'border-brand-600' : 'border-transparent shadow-sm'}`}>
                  <input type="radio" name="address" checked={addressId === a._id} onChange={() => setAddressId(a._id)} className="mt-1 accent-brand-600" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-bold">{a.label}</span>
                    <span className="block text-slate-600">{a.line1}{a.line2 && `, ${a.line2}`}, {a.city} - {a.pincode}</span>
                    <span className="block text-slate-500">Phone: {a.phone}</span>
                  </span>
                  <button type="button" onClick={(e) => { e.preventDefault(); removeAddress(a._id); }} className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                </label>
              ))}
            </div>
            {adding || (addresses.status === 'ready' && list.length === 0) ? (
              <div className="mt-3">
                <AddressForm
                  onSaved={(a) => { setAddressId(a._id); setAdding(false); addresses.reload(); }}
                  onCancel={list.length > 0 ? () => setAdding(false) : undefined}
                />
              </div>
            ) : (
              <button onClick={() => setAdding(true)} className="mt-3 text-sm font-semibold text-brand-700 hover:underline">+ Add a new address</button>
            )}
          </section>

          <section aria-label="Delivery slot">
            <h2 className="mb-2 font-bold">2. Delivery slot</h2>
            <div className="space-y-2">
              {(slots.data?.items ?? []).map((s) => (
                <label key={s.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white p-4 text-sm font-semibold ${slot === s.id ? 'border-brand-600' : 'border-transparent shadow-sm'}`}>
                  <input type="radio" name="slot" checked={slot === s.id} onChange={() => setSlot(s.id)} className="accent-brand-600" />
                  {s.label}
                  {s.id === 'express' && <span className="ml-auto rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-800">Fastest</span>}
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <BillSummary totals={cart} />
          {cart.hasIssues && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              Some items are unavailable. Open your cart to review them.
            </p>
          )}
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Demo payment.</strong> No real money moves and no card or UPI details are collected. Just press the button.
          </div>
          <button onClick={pay} disabled={!canPay} className="w-full rounded-xl bg-accent-500 py-4 text-lg font-extrabold text-white shadow-md hover:bg-accent-600 disabled:opacity-50">
            {placing ? 'Placing order…' : `Pay (Demo) ${formatPrice(cart.grandTotal)}`}
          </button>
        </aside>
      </div>
    </div>
  );
}
