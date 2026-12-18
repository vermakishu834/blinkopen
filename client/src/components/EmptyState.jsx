export default function EmptyState({ icon = '🛒', title, hint, action }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16 text-center">
      <div className="text-5xl" aria-hidden="true">{icon}</div>
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
