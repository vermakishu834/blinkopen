// Vertical timeline: done = green tick, current = pulsing dot, later = grey.
export default function TrackingSteps({ steps, cancelled }) {
  if (cancelled) return <p className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700">This order was cancelled.</p>;
  return (
    <ol className="space-y-0" aria-label="Order progress">
      {steps.map((s, i) => (
        <li key={s.key} aria-current={s.current ? 'step' : undefined} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className={`grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${s.done ? 'bg-brand-600 text-white' : s.current ? 'animate-pulse bg-accent-500 text-white' : 'bg-slate-200 text-slate-400'}`}>
              {s.done ? '✓' : i + 1}
            </span>
            {i < steps.length - 1 && <span className={`my-1 w-0.5 flex-1 min-h-6 ${s.done ? 'bg-brand-600' : 'bg-slate-200'}`} />}
          </div>
          <div className={`pb-5 pt-0.5 text-sm ${s.current ? 'font-extrabold' : s.done ? 'font-semibold' : 'text-slate-400'}`}>{s.label}</div>
        </li>
      ))}
    </ol>
  );
}
