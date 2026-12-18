import { Link, useSearchParams } from 'react-router-dom';
import ProductGrid, { ProductGridSkeleton } from '../components/ProductGrid.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { usePagedProducts } from '../hooks/usePagedProducts.js';

export default function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').trim().slice(0, 50);
  const list = usePagedProducts({ q }, q !== '');

  if (!q) return <EmptyState icon="🔎" title="Search for groceries" hint='Try "milk", "bread" or "chips".' />;

  return (
    <div>
      {/* {q} is rendered as TEXT by React, so a search like <script> shows literally and cannot run. */}
      <h1 className="text-xl font-extrabold">Results for “{q}”</h1>
      <div className="mt-4">
        {list.status === 'loading' && <ProductGridSkeleton />}
        {list.status === 'error' && <EmptyState icon="⚠️" title="Search failed" hint={list.error?.message} />}
        {list.status === 'ready' && list.items.length === 0 && (
          <EmptyState icon="🔍" title={`No results for “${q}”`} hint="Check the spelling or try a shorter word."
            action={<Link to="/" className="font-semibold text-brand-700">Browse categories</Link>} />
        )}
        {list.status === 'ready' && list.items.length > 0 && (
          <>
            <p className="mb-3 text-sm text-slate-500">{list.total} {list.total === 1 ? 'product' : 'products'}</p>
            <ProductGrid items={list.items} />
            {list.hasMore && (
              <div className="mt-6 text-center">
                <button onClick={list.loadMore} disabled={list.more} className="rounded-xl border border-brand-600 px-6 py-2.5 font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50">
                  {list.more ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
