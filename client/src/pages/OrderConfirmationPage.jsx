import { Link, useParams } from 'react-router-dom';
import { useOrder } from '../hooks/useOrder.js';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { formatPrice } from '../utils/formatPrice.js';
import { formatDateTime } from '../utils/orderUi.js';

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const { status, order, error } = useOrder(id, 0); // no polling needed here

  if (status === 'loading') return <Skeleton className="mx-auto h-72 max-w-lg" />;
  if (status === 'error') return <EmptyState icon="🔍" title="Order not found" hint={error?.message} action={<Link to="/orders" className="font-semibold text-brand-700">My orders</Link>} />;

  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-brand-100 text-4xl text-brand-700" aria-hidden="true">✓</div>
      <h1 className="mt-4 text-2xl font-extrabold">Order placed!</h1>
      <p className="mt-1 text-slate-500">This is a demo order. Nothing real was bought or charged.</p>

      <dl className="mt-6 space-y-3 rounded-2xl bg-white p-5 text-left text-sm shadow-sm">
        <div className="flex justify-between"><dt className="text-slate-500">Order ID</dt><dd className="font-mono font-semibold">{order._id.slice(-8).toUpperCase()}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Total (demo)</dt><dd className="font-bold">{formatPrice(order.grandTotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Delivery slot</dt><dd className="font-semibold">{order.slot}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Expected by</dt><dd className="font-semibold">{formatDateTime(order.etaAt)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="shrink-0 text-slate-500">Deliver to</dt>
          <dd className="text-right">{order.addressSnapshot.line1}, {order.addressSnapshot.city} - {order.addressSnapshot.pincode}</dd></div>
      </dl>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to={`/orders/${order._id}`} className="rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">Track order</Link>
        <Link to="/" className="rounded-xl border border-slate-300 px-6 py-3 font-semibold hover:bg-white">Continue shopping</Link>
      </div>
    </div>
  );
}
