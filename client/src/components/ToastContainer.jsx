import { useToastStore } from '../store/toastStore.js';

const STYLES = {
  success: 'bg-brand-700 text-white',
  error: 'bg-red-600 text-white',
  info: 'bg-slate-800 text-white',
};

// Messages are rendered as plain text by React, so they can't inject HTML.
export default function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${STYLES[t.type]}`}
        >
          <span>{t.message}</span>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">✕</button>
        </div>
      ))}
    </div>
  );
}
