import { useMemo } from 'react';
import Banners from '../components/Banners.jsx';
import CategoryGrid from '../components/CategoryGrid.jsx';
import ProductRow from '../components/ProductRow.jsx';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useApi } from '../hooks/useApi.js';
import { useLocationStore } from '../store/locationStore.js';

export default function Home() {
  const cats = useApi('/categories');
  const best = useApi('/products/bestsellers?limit=50');
  const { location, openModal } = useLocationStore();

  // One "Bestsellers" row per category, in the same order as the category grid.
  const rows = useMemo(() => {
    if (!cats.data || !best.data) return [];
    return cats.data.items
      .map((c) => ({ category: c, items: best.data.items.filter((p) => p.category?.slug === c.slug) }))
      .filter((r) => r.items.length > 0);
  }, [cats.data, best.data]);

  return (
    <div>
      {!location && (
        <button onClick={openModal} className="mb-4 w-full rounded-2xl bg-brand-50 px-4 py-3 text-left text-sm font-semibold text-brand-800 hover:bg-brand-100">
          📍 Enter your pincode to see delivery time →
        </button>
      )}
      <Banners />
      <CategoryGrid categories={cats.data?.items ?? []} loading={cats.status === 'loading'} />

      {best.status === 'loading' && (
        <div className="mt-8 flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-60 w-40 shrink-0" />)}
        </div>
      )}
      {(best.status === 'error' || cats.status === 'error') && (
        <EmptyState icon="⚠️" title="Could not load the store" hint="Check that the server is running, then try again."
          action={<button onClick={() => { cats.reload(); best.reload(); }} className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Retry</button>} />
      )}
      {rows.map((r) => (
        <ProductRow key={r.category._id} title={`Bestsellers in ${r.category.name}`} items={r.items} seeAllTo={`/c/${r.category.slug}`} />
      ))}
    </div>
  );
}
