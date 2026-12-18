import { Link } from 'react-router-dom';
import Skeleton from './Skeleton.jsx';

export default function CategoryGrid({ categories, loading }) {
  return (
    <section className="mt-8" aria-label="Shop by category">
      <h2 className="mb-3 text-lg font-extrabold">Shop by category</h2>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
        {loading
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)
          : categories.map((c) => (
              <Link key={c._id} to={`/c/${c.slug}`} className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3 text-center shadow-sm transition hover:shadow-md active:scale-95">
                <img src={c.image} alt="" className="h-16 w-16 rounded-xl" loading="lazy" />
                <span className="text-xs font-semibold leading-tight sm:text-sm">{c.name}</span>
              </Link>
            ))}
      </div>
    </section>
  );
}
