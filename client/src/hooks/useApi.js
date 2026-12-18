import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Loads data from a GET url. Returns { status: 'loading'|'ready'|'error', data, error, reload }.
// Ignores answers that arrive after the page/url changed (no stale flashes).
export function useApi(url) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let ignore = false;
    setState((s) => ({ ...s, status: 'loading' }));
    api.get(url)
      .then((data) => !ignore && setState({ status: 'ready', data, error: null }))
      .catch((error) => !ignore && setState({ status: 'error', data: null, error }));
    return () => { ignore = true; };
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
