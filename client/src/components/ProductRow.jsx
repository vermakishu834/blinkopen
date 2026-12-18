import { Link } from 'react-router-dom';
import ProductCard from './ProductCard.jsx';

// Horizontally scrolling row of cards (swipe on phones).
export default function ProductRow({ title, items, seeAllTo }) {
  return (
    <section className="mt-8" aria-label={title}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {seeAllTo && <Link to={seeAllTo} className="text-sm font-semibold text-brand-700 hover:underline">See all</Link>}
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {items.map((p) => (
          <div key={p._id} className="w-40 shrink-0 snap-start sm:w-44"><ProductCard product={p} /></div>
        ))}
      </div>
    </section>
  );
}
