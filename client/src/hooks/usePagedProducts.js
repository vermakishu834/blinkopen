import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const LIMIT = 20;

// Product list with "Load more". `query` is e.g. { category: 'snacks' } or { q: 'milk' }.
export function usePagedProducts(query, enabled = true) {
  const key = new URLSearchParams(query).toString(); // safely URL-encoded
  const [state, setState] = useState({ status: 'loading', items: [], page: 1, pages: 0, total: 0, more: false });

  useEffect(() => {
    if (!enabled) return undefined; // e.g. empty search box: don't call the API
    let ignore = false;
    setState({ status: 'loading', items: [], page: 1, pages: 0, total: 0, more: false });
    api.get(`/products?${key}&limit=${LIMIT}&page=1`)
      .then((r) => !ignore && setState({ status: 'ready', items: r.items, page: 1, pages: r.pages, total: r.total, more: false }))
      .catch((error) => !ignore && setState((s) => ({ ...s, status: 'error', error })));
    return () => { ignore = true; };
  }, [key, enabled]);

  async function loadMore() {
    setState((s) => ({ ...s, more: true }));
    try {
      const r = await api.get(`/products?${key}&limit=${LIMIT}&page=${state.page + 1}`);
      setState((s) => ({ ...s, items: [...s.items, ...r.items], page: s.page + 1, more: false }));
    } catch {
      setState((s) => ({ ...s, more: false }));
    }
  }
  return { ...state, hasMore: state.page < state.pages, loadMore };
}
