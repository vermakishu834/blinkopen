import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { toast } from '../../store/toastStore.js';
import ProductForm from '../../components/admin/ProductForm.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatPrice } from '../../utils/formatPrice.js';

function StockEditor({ product, onSaved }) {
  const [value, setValue] = useState(String(product.stock));
  const [busy, setBusy] = useState(false);
  const valid = /^\d{1,6}$/.test(value);
  const changed = valid && Number(value) !== product.stock;

  async function save() {
    setBusy(true);
    try {
      await api.patch(`/admin/products/${product._id}/stock`, { stock: Number(value) });
      toast.success('Stock updated');
      onSaved();
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="flex items-center gap-1">
      <input inputMode="numeric" aria-label={`Stock for ${product.name}`} value={value} onChange={(e) => setValue(e.target.value)}
        className={`w-20 rounded-lg border px-2 py-1.5 text-sm ${valid ? 'border-slate-300' : 'border-red-400'} ${product.stock <= 5 ? 'bg-amber-50' : ''}`} />
      <button onClick={save} disabled={!changed || busy} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">Set</button>
    </div>
  );
}

export default function AdminProducts() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const query = new URLSearchParams({ page, limit: 15, ...(search && { q: search }) }).toString();
  const list = useApi(`/admin/products?${query}`);
  const cats = useApi('/categories');

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/products/${p._id}`);
      toast.success('Product deleted');
      list.reload();
    } catch (err) { toast.error(err.message); }
  }

  const data = list.data;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q.trim()); }} className="flex-1" role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={50} placeholder="Search products…" aria-label="Search products"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-brand-600 focus:outline-none" />
        </form>
        <button onClick={() => setEditing('new')} disabled={!cats.data} className="rounded-xl bg-accent-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-600 disabled:opacity-50">+ Add product</button>
      </div>

      <div className="mt-4 space-y-2">
        {!data && list.status === 'loading' && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        {list.status === 'error' && <EmptyState icon="⚠️" title="Could not load products" hint={list.error?.message} action={<button onClick={list.reload} className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Retry</button>} />}
        {data && data.items.length === 0 && <EmptyState icon="📦" title="No products found" />}
        {data?.items.map((p) => (
          <article key={p._id} className={`flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ${p.isActive ? '' : 'opacity-60'}`}>
            <img src={p.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 basis-40">
              <div className="truncate font-semibold">{p.name} <span className="font-normal text-slate-500">· {p.weight}</span></div>
              <div className="text-xs text-slate-500">
                {p.category?.name} · {formatPrice(p.price)} <span className="line-through">{formatPrice(p.mrp)}</span>
                {!p.isActive && <span className="ml-2 rounded bg-slate-200 px-1.5 font-semibold">Hidden</span>}
                {p.isBestseller && <span className="ml-2 rounded bg-amber-100 px-1.5 font-semibold text-amber-800">Bestseller</span>}
              </div>
            </div>
            <StockEditor key={`${p._id}-${p.stock}`} product={p} onSaved={list.reload} />
            <div className="flex gap-2 text-sm font-semibold">
              <button onClick={() => setEditing(p)} className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Edit</button>
              <button onClick={() => remove(p)} className="rounded-lg border border-red-200 px-3 py-1.5 text-red-600 hover:bg-red-50">Delete</button>
            </div>
          </article>
        ))}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-40">← Prev</button>
          <span>Page {data.page} of {data.pages} ({data.total})</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-40">Next →</button>
        </div>
      )}

      {editing && cats.data && (
        <ProductForm
          key={editing === 'new' ? 'new' : editing._id}
          product={editing === 'new' ? null : editing}
          categories={cats.data.items}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); list.reload(); }}
        />
      )}
    </div>
  );
}
