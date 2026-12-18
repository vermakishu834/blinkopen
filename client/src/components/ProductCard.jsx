import QtyStepper from './QtyStepper.jsx';
import { useCartControls } from '../hooks/useCartControls.js';
import { formatPrice } from '../utils/formatPrice.js';

// All text is rendered through React (auto-escaped). No HTML injection is possible here.
export default function ProductCard({ product: p }) {
  const { qty, change } = useCartControls(p._id);
  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
      <div className="relative">
        {p.discountPercent > 0 && (
          <span className="absolute left-0 top-0 rounded-md bg-accent-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
            {p.discountPercent}% OFF
          </span>
        )}
        <img src={p.image} alt={p.name} loading="lazy" className="mx-auto aspect-square w-full max-w-[140px] rounded-xl object-cover" />
      </div>
      <h3 className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-tight">{p.name}</h3>
      <p className="text-xs text-slate-500">{p.weight}</p>
      {p.stock > 0 && p.stock <= 5 && <p className="text-xs font-medium text-accent-600">Only {p.stock} left</p>}
      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
        <div>
          <div className="text-sm font-bold">{formatPrice(p.price)}</div>
          {p.mrp > p.price && <div className="text-xs text-slate-400 line-through">{formatPrice(p.mrp)}</div>}
        </div>
        <QtyStepper qty={qty} stock={p.stock} onChange={change} size="sm" label={p.name} />
      </div>
    </article>
  );
}
