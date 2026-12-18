import { Link, useParams } from 'react-router-dom';
import ProductGrid, { ProductGridSkeleton } from '../components/ProductGrid.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePagedProducts } from '../hooks/usePagedProducts.js';

export default function CategoryPage() {
  const { slug } = useParams();
  const cats = useApi('/categories');
  const list = usePagedProducts({ category: slug });
  const current = cats.data?.items.find((c) => c.slug === slug);

  if (cats.status === 'ready' && !current) {
    return <EmptyState icon="🧭" title="Category not found" action={<Link to="/" className="font-semibold text-brand-700">Back to home</Link>} />;
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold">{current?.name ?? 'Loading…'}</h1>
      <nav aria-label="Categories" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-2">
        {cats.data?.items.map((c) => (
          <Link key={c._id} to={`/c/${c.slug}`} aria-current={c.slug === slug ? 'page' : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${c.slug === slug ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 shadow-sm hover:bg-brand-50'}`}>
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="mt-4">
        {list.status === 'loading' && <ProductGridSkeleton />}
        {list.status === 'error' && <EmptyState icon="⚠️" title="Could not load products" hint={list.error?.message} />}
        {list.status === 'ready' && list.items.length === 0 && <EmptyState icon="📦" title="Nothing here yet" hint="This category has no products." />}
        {list.status === 'ready' && list.items.length > 0 && (
          <>
            <p className="mb-3 text-sm text-slate-500">{list.total} products</p>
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
