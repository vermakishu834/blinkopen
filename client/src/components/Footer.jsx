import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white pb-24 sm:pb-8">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2 max-w-xs text-sm text-slate-500">
              A practice project that imitates the look and feel of a quick-commerce app.
            </p>
          </div>
          <nav className="flex gap-6 text-sm text-slate-600" aria-label="Footer">
            <Link to="/" className="hover:text-brand-700">Home</Link>
            <Link to="/orders" className="hover:text-brand-700">My orders</Link>
          </nav>
        </div>
        {/* Required disclaimer */}
        <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          Demo project for portfolio purposes. Not a real store. No real orders or payments.
        </p>
      </div>
    </footer>
  );
}
