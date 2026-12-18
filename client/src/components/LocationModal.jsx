import { useState } from 'react';
import { useLocationStore } from '../store/locationStore.js';
import { toast } from '../store/toastStore.js';

export default function LocationModal() {
  const { modalOpen, closeModal, check, location } = useLocationStore();
  const [pincode, setPincode] = useState(location?.pincode ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  if (!modalOpen) return null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await check(pincode);
      setResult(r);
      if (r.serviceable) {
        toast.success(`Delivery in ${r.minutes} minutes`);
        closeModal();
        setResult(null);
      }
    } catch (err) {
      toast.error(err.details?.[0]?.message ?? err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={closeModal}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Choose delivery location"
        className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl"
      >
        <h2 className="text-lg font-bold">Where should we deliver?</h2>
        <p className="mt-1 text-sm text-slate-500">Enter your 6-digit pincode (demo: any pincode not starting with 9).</p>
        <input
          autoFocus
          inputMode="numeric"
          maxLength={6}
          value={pincode}
          onChange={(e) => { setPincode(e.target.value.replace(/\D/g, '')); setResult(null); }}
          placeholder="e.g. 400001"
          aria-label="Pincode"
          className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg tracking-widest focus:border-brand-600 focus:outline-none"
        />
        {result && !result.serviceable && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-600">Sorry, we do not deliver to {result.pincode} yet.</p>
        )}
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={closeModal} className="flex-1 rounded-xl border border-slate-300 py-3 font-semibold">Cancel</button>
          <button disabled={busy || pincode.length !== 6} className="flex-1 rounded-xl bg-brand-600 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? 'Checking…' : 'Check'}
          </button>
        </div>
      </form>
    </div>
  );
}
