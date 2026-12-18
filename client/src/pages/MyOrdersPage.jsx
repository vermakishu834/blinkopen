import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';
import OrderStatusBadge from '../components/OrderStatusBadge.jsx';
import { formatPrice } from '../utils/formatPrice.js';
import { formatDateTime } from '../utils/orderUi.js';

export default function MyOrdersPage() {
  const { status, data, error, reload } = useApi('/orders');

  return (
    <div>
      <h1 className="text-2xl font-extrabold">My orders</h1>
      <div className="mt-4 space-y-3">
        {status === 'loading' && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        {status === 'error' && (
          <EmptyState icon="⚠️" title="Could not load orders" hint={error?.message}
            action={<button onClick={reload} className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Retry</button>} />
        )}
        {status === 'ready' && data.items.length === 0 && (
          <EmptyState icon="📦" title="No orders yet" hint="Your demo orders will show up here."
            action={<Link to="/" className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Start shopping</Link>} />
        )}
        {status === 'ready' && data.items.map((o) => (
          <Link key={o._id} to={`/orders/${o._id}`} className="block rounded-2xl bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold">#{o._id.slice(-8).toUpperCase()}</span>
              <OrderStatusBadge status={o.status} />
            </div>
            <p className="mt-1 truncate text-sm text-slate-600">
              {o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
            </p>
            <div className="mt-2 flex justify-between text-sm">
              <span className="text-slate-500">{formatDateTime(o.placedAt)}</span>
              <span className="font-bold">{formatPrice(o.grandTotal)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
