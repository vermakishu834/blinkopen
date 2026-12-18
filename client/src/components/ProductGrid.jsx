import ProductCard from './ProductCard.jsx';
import Skeleton from './Skeleton.jsx';

export const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5';

export function ProductGridSkeleton({ count = 10 }) {
  return (
    <div className={GRID} aria-label="Loading products" aria-busy="true">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className="h-60" />)}
    </div>
  );
}

export default function ProductGrid({ items }) {
  return (
    <div className={GRID}>
      {items.map((p) => <ProductCard key={p._id} product={p} />)}
    </div>
  );
}
