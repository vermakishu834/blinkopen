import { MAX_QTY } from '../store/cartStore.js';

// "ADD" turns into  [ - 2 + ]. `stock` limits how high + can go.
export default function QtyStepper({ qty, stock = MAX_QTY, onChange, size = 'md', label = 'item' }) {
  const max = Math.min(MAX_QTY, stock);
  const pad = size === 'sm' ? 'h-8' : 'h-9';

  if (stock <= 0) {
    return <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">Out of stock</span>;
  }
  if (qty === 0) {
    return (
      <button
        onClick={() => onChange(1)}
        aria-label={`Add ${label}`}
        className={`${pad} rounded-lg border border-brand-600 bg-brand-50 px-5 text-sm font-bold text-brand-700 transition hover:bg-brand-100 active:scale-95`}
      >
        ADD
      </button>
    );
  }
  return (
    <div className={`${pad} inline-flex items-center overflow-hidden rounded-lg bg-brand-600 text-white`} role="group" aria-label={`Quantity of ${label}`}>
      <button onClick={() => onChange(qty - 1)} aria-label={`Remove one ${label}`} className="h-full w-9 text-lg font-bold hover:bg-brand-700 active:scale-90">−</button>
      <span className="w-6 text-center text-sm font-bold" aria-live="polite">{qty}</span>
      <button
        onClick={() => onChange(qty + 1)}
        disabled={qty >= max}
        aria-label={`Add one more ${label}`}
        className="h-full w-9 text-lg font-bold hover:bg-brand-700 active:scale-90 disabled:opacity-40"
      >+</button>
    </div>
  );
}
