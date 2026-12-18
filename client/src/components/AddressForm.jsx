import { useState } from 'react';
import { api } from '../api/client.js';
import { toast } from '../store/toastStore.js';

const EMPTY = { label: 'Home', line1: '', line2: '', city: '', pincode: '', phone: '' };

export default function AddressForm({ onSaved, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const digits = (k, max) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.replace(/\D/g, '').slice(0, max) }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { address } = await api.post('/addresses', form);
      toast.success('Address saved');
      onSaved(address);
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = 'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none';
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="font-bold">Add a new address</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Label<input required maxLength={30} value={form.label} onChange={set('label')} className={input} /></label>
        <label className="text-sm font-semibold">Phone (10 digits)<input required inputMode="numeric" value={form.phone} onChange={digits('phone', 10)} placeholder="9876543210" className={input} /></label>
      </div>
      <label className="block text-sm font-semibold">Address line 1<input required minLength={3} maxLength={120} value={form.line1} onChange={set('line1')} className={input} /></label>
      <label className="block text-sm font-semibold">Address line 2 (optional)<input maxLength={120} value={form.line2} onChange={set('line2')} className={input} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">City<input required minLength={2} maxLength={60} value={form.city} onChange={set('city')} className={input} /></label>
        <label className="text-sm font-semibold">Pincode<input required inputMode="numeric" value={form.pincode} onChange={digits('pincode', 6)} placeholder="400001" className={input} /></label>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
      <div className="flex gap-3">
        {onCancel && <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</button>}
        <button disabled={busy} className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save address'}</button>
      </div>
    </form>
  );
}
