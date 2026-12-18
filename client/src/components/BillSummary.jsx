import { formatPrice } from '../utils/formatPrice.js';

// Shows numbers that came from the SERVER (cart or order). It never calculates money itself.
export default function BillSummary({ totals, title = 'Bill summary' }) {
  const row = 'flex justify-between text-sm text-slate-600';
  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm" aria-label={title}>
      <h3 className="font-bold">{title}</h3>
      <div className={row}><span>Item total</span><span>{formatPrice(totals.itemTotal)}</span></div>
      <div className={row}>
        <span>Delivery fee</span>
        <span className={totals.deliveryFee === 0 ? 'font-semibold text-brand-700' : ''}>
          {totals.deliveryFee === 0 ? 'FREE' : formatPrice(totals.deliveryFee)}
        </span>
      </div>
      <div className={row}><span>Handling fee</span><span>{formatPrice(totals.handlingFee)}</span></div>
      <div className="flex justify-between border-t border-dashed border-slate-300 pt-2 text-base font-extrabold">
        <span>Grand total</span><span>{formatPrice(totals.grandTotal)}</span>
      </div>
    </section>
  );
}
