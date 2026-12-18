import { Link, useParams } from 'react-router-dom';
import { useOrder } from '../hooks/useOrder.js';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';
import TrackingSteps from '../components/TrackingSteps.jsx';
import Countdown from '../components/Countdown.jsx';
import BillSummary from '../components/BillSummary.jsx';
import OrderStatusBadge from '../components/OrderStatusBadge.jsx';
import { formatPrice } from '../utils/formatPrice.js';
import { formatDateTime } from '../utils/orderUi.js';

export default function OrderTrackingPage() {
  const { id } = useParams();
  const { status, order, fetchedAt, error } = useOrder(id);

  if (status === 'loading') return <Skeleton className="h-96 w-full" />;
  if (status === 'error') {
    return <EmptyState icon="🔍" title="Order not found" hint={error?.message}
      action={<Link to="/orders" className="font-semibold text-brand-700">Back to my orders</Link>} />;
  }

  const t = order.tracking;
  const cancelled = order.status === 'cancelled';
  const delivered = order.status === 'delivered';

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Track order</h1>
          <OrderStatusBadge status={order.status} />
        </div>

        <section className="rounded-2xl bg-white p-6 text-center shadow-sm" aria-label="Delivery countdown">
          {delivered ? (
            <><div className="text-5xl" aria-hidden="true">🎉</div><p className="mt-2 text-xl font-extrabold">Delivered!</p><p className="text-sm text-slate-500">Enjoy your demo groceries.</p></>
          ) : cancelled ? (
            <p className="text-lg font-bold text-red-700">Order cancelled</p>
          ) : (
            <><p className="text-sm font-semibold text-slate-500">Arriving in</p>
              <Countdown secondsRemaining={t.secondsRemaining} fetchedAt={fetchedAt} />
              <p className="mt-1 text-xs text-slate-500">minutes : seconds</p></>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm"><TrackingSteps steps={t.steps} cancelled={cancelled} /></section>

        <section className="rounded-2xl bg-white p-5 text-sm shadow-sm" aria-label="Items">
          <h2 className="mb-2 font-bold">Items</h2>
          <ul className="divide-y divide-slate-100">
            {order.items.map((i) => (
              <li key={i.product} className="flex justify-between py-2">
                <span>{i.name} <span className="text-slate-500">({i.weight}) × {i.qty}</span></span>
                <span className="font-semibold">{formatPrice(i.unitPrice * i.qty)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="space-y-4">
        <BillSummary totals={order} title="Bill" />
        <section className="rounded-2xl bg-white p-4 text-sm shadow-sm" aria-label="Delivery details">
          <h3 className="font-bold">Delivery details</h3>
          <p className="mt-2 text-slate-600">{order.addressSnapshot.line1}{order.addressSnapshot.line2 && `, ${order.addressSnapshot.line2}`}, {order.addressSnapshot.city} - {order.addressSnapshot.pincode}</p>
          <p className="mt-1 text-slate-500">Slot: {order.slot}</p>
          <p className="mt-1 text-slate-500">Placed: {formatDateTime(order.placedAt)}</p>
          <p className="mt-1 text-xs text-slate-400">Order {order._id.slice(-8).toUpperCase()} · Demo payment</p>
        </section>
      </aside>
    </div>
  );
}
