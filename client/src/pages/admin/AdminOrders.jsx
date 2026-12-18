import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { toast } from '../../store/toastStore.js';
import OrderStatusBadge from '../../components/OrderStatusBadge.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatPrice } from '../../utils/formatPrice.js';
import { STATUS_LABEL, formatDateTime } from '../../utils/orderUi.js';

const STATUSES = ['placed', 'packing', 'out_for_delivery', 'delivered', 'cancelled'];

function StatusSelect({ order, onChanged }) {
  const [busy, setBusy] = useState(false);
  const locked = order.status === 'cancelled'; // cancelled is final (server rule)

  async function change(e) {
    const status = e.target.value;
    if (status === order.status) return;
    if (status === 'cancelled' && !window.confirm('Cancel this order? Its stock will be returned. This cannot be undone.')) return;
    setBusy(true);
    try {
      await api.patch(`/admin/orders/${order._id}/status`, { status });
      toast.success(`Status set to "${STATUS_LABEL[status]}"`);
      onChanged();
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  }
  return (
    <select value={order.status} onChange={change} disabled={busy || locked} aria-label={`Status of order ${order._id.slice(-8)}`}
      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold disabled:opacity-50">
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
    </select>
  );
}

export default function AdminOrders() {
  const [page, setPage] = useState(1);
  const list = useApi(`/admin/orders?page=${page}&limit=15`);
  const data = list.data;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Setting a status by hand stops the automatic timeline for that order.</p>
        <button onClick={list.reload} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold hover:bg-slate-50">Refresh</button>
      </div>
      <div className="mt-4 space-y-2">
        {!data && list.status === 'loading' && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        {list.status === 'error' && <EmptyState icon="⚠️" title="Could not load orders" hint={list.error?.message} />}
        {data && data.items.length === 0 && <EmptyState icon="📦" title="No orders yet" />}
        {data?.items.map((o) => (
          <article key={o._id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold">#{o._id.slice(-8).toUpperCase()}</span>
              <OrderStatusBadge status={o.status} />
            </div>
            {/* Names/emails are plain text in React, so they cannot run HTML or scripts. */}
            <p className="mt-1 text-sm text-slate-600">{o.user?.name} · {o.user?.email}</p>
            <p className="mt-1 truncate text-sm text-slate-600">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
            <p className="text-xs text-slate-500">{o.addressSnapshot.city} - {o.addressSnapshot.pincode} · {formatDateTime(o.placedAt)}</p>
            <div className="mt-3 flex items-center justify-between">
              <span className="font-extrabold">{formatPrice(o.grandTotal)}</span>
              <StatusSelect order={o} onChanged={list.reload} />
            </div>
          </article>
        ))}
      </div>
      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-40">← Prev</button>
          <span>Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-40">Next →</button>
        </div>
      )}
    </div>
  );
}
