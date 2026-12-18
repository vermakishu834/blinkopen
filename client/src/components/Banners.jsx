import { Link } from 'react-router-dom';

// Original demo offers (no real brand wording). Plain gradients, no copyrighted artwork.
const BANNERS = [
  { to: '/c/fruits-vegetables', title: 'Fresh picks, fast', text: 'Fruits & vegetables delivered in minutes', bg: 'from-brand-600 to-brand-400' },
  { to: '/c/snacks', title: 'Snack time', text: 'Up to 25% off on chips, cookies and more', bg: 'from-accent-500 to-amber-400' },
  { to: '/c/dairy-bread', title: 'Free delivery', text: 'On orders of ₹199 and above', bg: 'from-indigo-600 to-sky-400' },
];

export default function Banners() {
  return (
    <section aria-label="Offers" className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
      {BANNERS.map((b) => (
        <Link key={b.title} to={b.to} className={`min-h-32 w-72 shrink-0 snap-start rounded-2xl bg-gradient-to-br ${b.bg} p-5 text-white shadow-sm sm:w-auto`}>
          <div className="text-xl font-extrabold">{b.title}</div>
          <div className="mt-1 text-sm opacity-95">{b.text}</div>
          <div className="mt-3 inline-block rounded-lg bg-white/90 px-3 py-1 text-xs font-bold text-slate-800">Shop now</div>
        </Link>
      ))}
    </section>
  );
}
