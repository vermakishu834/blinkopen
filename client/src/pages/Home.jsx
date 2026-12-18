import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';

// Step 9 proof-of-life: loads categories from the API (skeleton -> data -> error state).
// The real home page (banners, category grid, bestsellers) is built in Step 10.
export default function Home() {
  const [state, setState] = useState({ status: 'loading', items: [] });

  useEffect(() => {
    api.get('/categories')
      .then(({ items }) => setState({ status: 'ready', items }))
      .catch((err) => setState({ status: 'error', items: [], message: err.message }));
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-extrabold">Groceries in minutes</h1>
      <p className="mt-1 text-slate-500">Foundation check: these categories come from the API.</p>
      {state.status === 'loading' && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      )}
      {state.status === 'error' && <EmptyState icon="⚠️" title="Could not load" hint={state.message} />}
      {state.status === 'ready' && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {state.items.map((c) => (
            <li key={c._id} className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-white p-3 text-center text-sm font-semibold shadow-sm">
              <img src={c.image} alt="" className="h-12 w-12 rounded-lg" />
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
