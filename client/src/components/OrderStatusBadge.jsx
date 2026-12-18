import { STATUS_LABEL } from '../utils/orderUi.js';

const COLORS = {
  placed: 'bg-slate-100 text-slate-700',
  packing: 'bg-amber-100 text-amber-800',
  out_for_delivery: 'bg-sky-100 text-sky-800',
  delivered: 'bg-brand-100 text-brand-800',
  cancelled: 'bg-red-100 text-red-700',
};

export default function OrderStatusBadge({ status }) {
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${COLORS[status] ?? COLORS.placed}`}>{STATUS_LABEL[status] ?? status}</span>;
}
