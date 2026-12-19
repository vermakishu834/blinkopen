import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import Skeleton from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDateTime } from '../../utils/orderUi.js';

const pageButton = 'rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-40';

// View only. The server never sends passwords (not even the scrambled version), addresses or phones.
export default function AdminUsers() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page, limit: 15, ...(q && { q }) });
  const list = useApi(`/admin/users?${params}`);
  const data = list.data;

  function search(e) {
    e.preventDefault();
    setPage(1);
    setQ(text.trim());
  }

  return (
    <div>
      <form onSubmit={search} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={50} type="search"
          placeholder="Search name or email" aria-label="Search users"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm" />
        <button className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Search</button>
      </form>
      {data && <p className="mt-3 text-sm text-slate-500">{data.total} {data.total === 1 ? 'user' : 'users'}{q && ` matching "${q}"`}</p>}
      <div className="mt-3 space-y-2">
        {!data && list.status === 'loading' && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        {list.status === 'error' && <EmptyState icon="⚠️" title="Could not load users" hint={list.error?.message} />}
        {data && data.items.length === 0 && <EmptyState icon="👤" title="No users found" />}
        {data?.items.map((u) => (
          <article key={u._id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
            {/* Names/emails are plain text in React, so they cannot run HTML or scripts. */}
            <div className="min-w-0">
              <p className="truncate font-bold">
                {u.name}
                {u.role === 'admin' && <span className="ml-2 rounded-md bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">Admin</span>}
              </p>
              <p className="truncate text-sm text-slate-600">{u.email}</p>
              <p className="text-xs text-slate-500">Joined {formatDateTime(u.createdAt)}</p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-slate-700">{u.orderCount} {u.orderCount === 1 ? 'order' : 'orders'}</span>
          </article>
        ))}
      </div>
      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className={pageButton}>← Prev</button>
          <span>Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className={pageButton}>Next →</button>
        </div>
      )}
    </div>
  );
}
