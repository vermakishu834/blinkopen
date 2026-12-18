import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useAuthStore } from '../store/authStore.js';
import { useCartStore } from '../store/cartStore.js';
import { useLocationStore } from '../store/locationStore.js';
import { toast } from '../store/toastStore.js';

export default function Header() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const { user, logout } = useAuthStore();
  const { count, openDrawer } = useCartStore();
  const { location, openModal } = useLocationStore();

  function search(e) {
    e.preventDefault();
    const text = q.trim();
    if (text) navigate(`/search?q=${encodeURIComponent(text)}`);
  }
  async function signOut() {
    await logout();
    toast.info('Logged out');
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" aria-label="BlinkOpen home"><Logo /></Link>

        <button
          onClick={openModal}
          className="min-w-0 flex-1 text-left sm:flex-none sm:border-l sm:border-slate-200 sm:pl-4"
          aria-label="Change delivery location"
        >
          <span className="block text-sm font-bold leading-tight text-brand-700">
            {location?.serviceable ? `Delivery in ${location.minutes} mins` : 'Select location'}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {location ? `Pincode ${location.pincode} ▾` : 'Enter pincode ▾'}
          </span>
        </button>

        {/* On mobile the search bar wraps onto its own full-width row (order-last) */}
        <form onSubmit={search} role="search" className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={50}
            placeholder='Search "milk"'
            aria-label="Search products"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </form>

        <nav className="flex items-center gap-2" aria-label="Account">
          {user ? (
            <>
              {user.role === 'admin' && <Link to="/admin" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-accent-600 hover:bg-orange-50 sm:block">Admin</Link>}
              <Link to="/orders" className="hidden rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-100 sm:block">Orders</Link>
              <button onClick={signOut} className="hidden rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-100 sm:block">Logout</button>
            </>
          ) : (
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-100">Login</Link>
          )}
          <button
            onClick={openDrawer}
            aria-label={`Open cart, ${count} items`}
            className="relative rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
          >
            🛒 Cart
            {count > 0 && (
              <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-accent-500 px-1 text-xs">{count}</span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
