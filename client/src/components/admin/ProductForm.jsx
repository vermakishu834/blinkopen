import { useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { toast } from '../../store/toastStore.js';
import { rupeesToPaise, paiseToInput } from '../../utils/money.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

// Create (no `product`) or edit (with `product`). The checks below are for convenience;
// the SERVER re-validates everything (type, size, price rules) and is the real gatekeeper.
export default function ProductForm({ product, categories, onSaved, onClose }) {
  const editing = !!product;
  const [f, setF] = useState({
    name: product?.name ?? '',
    category: product?.category?._id ?? categories[0]?._id ?? '',
    weight: product?.weight ?? '',
    mrp: product ? paiseToInput(product.mrp) : '',
    price: product ? paiseToInput(product.price) : '',
    stock: product ? String(product.stock) : '20',
    description: product?.description ?? '',
    image: product?.image ?? '',
    isActive: product?.isActive ?? true,
    isBestseller: product?.isBestseller ?? false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return setError('Choose a JPG, PNG or WebP image.');
    if (file.size > MAX_BYTES) return setError('Image must be under 2MB.');
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { url } = await api.upload('/admin/uploads', fd);
      setF((s) => ({ ...s, image: url }));
      toast.success('Image uploaded');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const mrp = rupeesToPaise(f.mrp);
    const price = rupeesToPaise(f.price);
    if (mrp === null || price === null || mrp < 1 || price < 1) return setError('Enter MRP and price like 49 or 49.50.');
    if (price > mrp) return setError('Price cannot be higher than MRP.');
    if (!/^\d{1,6}$/.test(f.stock)) return setError('Stock must be a whole number.');

    setBusy(true);
    try {
      const body = {
        name: f.name, category: f.category, weight: f.weight, mrp, price,
        stock: Number(f.stock), description: f.description, image: f.image,
        isActive: f.isActive, isBestseller: f.isBestseller,
      };
      const { product: saved } = editing
        ? await api.put(`/admin/products/${product._id}`, body)
        : await api.post('/admin/products', body);
      toast.success(editing ? 'Product updated' : 'Product created');
      onSaved(saved);
    } catch (err) {
      setError(err.details?.[0] ? `${err.details[0].field}: ${err.details[0].message}` : err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = 'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        aria-label={editing ? 'Edit product' : 'Add product'}
        className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <h2 className="text-lg font-extrabold">{editing ? 'Edit product' : 'Add product'}</h2>

        <label className="block text-sm font-semibold">Name<input required minLength={2} maxLength={100} value={f.name} onChange={set('name')} className={input} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">Category
            <select value={f.category} onChange={set('category')} className={input}>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Weight / size<input required maxLength={30} value={f.weight} onChange={set('weight')} placeholder="500 ml" className={input} /></label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm font-semibold">MRP (₹)<input required inputMode="decimal" value={f.mrp} onChange={set('mrp')} placeholder="50" className={input} /></label>
          <label className="text-sm font-semibold">Price (₹)<input required inputMode="decimal" value={f.price} onChange={set('price')} placeholder="45" className={input} /></label>
          <label className="text-sm font-semibold">Stock<input required inputMode="numeric" value={f.stock} onChange={set('stock')} className={input} /></label>
        </div>
        <label className="block text-sm font-semibold">Description (plain text)
          <textarea maxLength={500} rows={2} value={f.description} onChange={set('description')} className={input} />
        </label>

        <div className="text-sm font-semibold">Image
          <div className="mt-1 flex items-center gap-3">
            {f.image ? <img src={f.image} alt="Preview" className="h-16 w-16 rounded-lg object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-lg bg-slate-100 text-xs text-slate-400">None</div>}
            <div>
              <input ref={fileRef} type="file" accept={ALLOWED.join(',')} onChange={upload} disabled={uploading} className="text-xs" />
              <p className="mt-1 text-xs font-normal text-slate-500">{uploading ? 'Uploading…' : 'JPG, PNG or WebP, up to 2MB.'}</p>
            </div>
          </div>
        </div>

        <div className="flex gap-6 text-sm font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} className="accent-brand-600" /> Visible in store</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.isBestseller} onChange={set('isBestseller')} className="accent-brand-600" /> Bestseller</label>
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-300 py-2.5 font-semibold">Cancel</button>
          <button disabled={busy || uploading} className="flex-1 rounded-xl bg-brand-600 py-2.5 font-bold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
